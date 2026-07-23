import { randomBytes } from 'node:crypto';
import { AuditLog, type IAuditLog } from '../models/AuditLog.js';
import { Product, type ProductDocument } from '../models/Product.js';
import {
  Order,
  toPublicOrder,
  type IOrderItem,
  type OrderStatus,
  type PublicOrder,
} from '../models/Order.js';
import { toPublicAuditLog, type PublicAuditLog } from '../models/AuditLog.js';
import type { CreateOrderInput } from '../schemas/order.schema.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * How many times a single item retries when it loses a race. Only ever exceeds
 * one iteration if stock *increases* between our full and partial attempts
 * (a concurrent restock), which is vanishingly rare — the cap is a safety net,
 * not a hot path.
 */
const MAX_FULFILL_ATTEMPTS = 5;

/** The outcome of fulfilling one line, plus the stock movement for the audit trail. */
interface ItemOutcome {
  productId: ProductDocument['id'];
  sku: string;
  requestedQty: number;
  fulfilledQty: number;
  backorderedQty: number;
  stockBefore: number;
  stockAfter: number;
}

/**
 * Fulfills one line against one product using only atomic, single-document
 * conditional updates. This is the heart of the concurrency guarantee: MongoDB
 * serializes writes to a document, so two orders racing for the same SKU can
 * never both pass their stock check — stock cannot go negative.
 *
 * Three outcomes, in order of attempt:
 *   1. stock >= requested        → deduct the full amount, nothing backordered
 *   2. 0 < stock < requested     → take whatever is left (set to 0), backorder the rest
 *   3. stock === 0               → fulfill nothing, backorder the whole line
 */
async function fulfillItem(
  userId: string,
  product: ProductDocument,
  requestedQty: number,
): Promise<ItemOutcome> {
  const base = {
    productId: product.id as string,
    sku: product.sku,
    requestedQty,
  };

  for (let attempt = 0; attempt < MAX_FULFILL_ATTEMPTS; attempt += 1) {
    // Attempt 1 — full fulfillment. The `quantity: { $gte }` guard is the lock:
    // it only matches, and only decrements, when there is genuinely enough.
    const full = await Product.findOneAndUpdate(
      { _id: product.id, userId, quantity: { $gte: requestedQty } },
      { $inc: { quantity: -requestedQty } },
      { new: true },
    );

    if (full) {
      return {
        ...base,
        fulfilledQty: requestedQty,
        backorderedQty: 0,
        stockBefore: full.quantity + requestedQty,
        stockAfter: full.quantity,
      };
    }

    // Attempt 2 — partial. Match only when there is some stock but not enough,
    // and atomically claim all of it by setting the level to 0. `before` tells
    // us exactly how much we took, which is guaranteed to be < requestedQty.
    const partial = await Product.findOneAndUpdate(
      { _id: product.id, userId, quantity: { $gt: 0, $lt: requestedQty } },
      { $set: { quantity: 0 } },
      { returnDocument: 'before' },
    );

    if (partial) {
      const taken = partial.quantity;
      return {
        ...base,
        fulfilledQty: taken,
        backorderedQty: requestedQty - taken,
        stockBefore: taken,
        stockAfter: 0,
      };
    }

    // Both guards failed. Either the product is genuinely out of stock — the
    // common case — or a concurrent restock changed it between our two attempts.
    // Re-read to tell them apart.
    const current = await Product.findById(product.id).select('quantity');
    const quantity = current?.quantity ?? 0;

    if (quantity === 0) {
      return {
        ...base,
        fulfilledQty: 0,
        backorderedQty: requestedQty,
        stockBefore: 0,
        stockAfter: 0,
      };
    }

    // Stock moved under us; loop and re-attempt against the new level.
  }

  // Retries exhausted under sustained contention. Back-order the line rather
  // than risk an over-deduction — never oversell.
  const finalDoc = await Product.findById(product.id).select('quantity');
  const finalQty = finalDoc?.quantity ?? 0;
  return {
    ...base,
    fulfilledQty: 0,
    backorderedQty: requestedQty,
    stockBefore: finalQty,
    stockAfter: finalQty,
  };
}

/** Derives the order-level status from the aggregate fulfillment. */
function deriveStatus(totalRequested: number, totalFulfilled: number): OrderStatus {
  if (totalFulfilled === 0) return 'BACKORDERED';
  if (totalFulfilled === totalRequested) return 'FULFILLED';
  return 'PARTIALLY_FULFILLED';
}

/** `ORD-` plus 8 hex chars. Collisions are checked against the unique index. */
function generateOrderId(): string {
  return `ORD-${randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Places an order for the given user.
 *
 * Stock is deducted first, atomically per item, then the order and its audit
 * trail are written. Because the deductions are the source of truth for stock,
 * a crash after deduction but before the order write would leave stock reduced
 * with no order record — the accepted trade-off of the atomic-update approach
 * (a transaction would close that window at the cost of a replica set). The
 * write window is a few milliseconds and the audit log records each deduction.
 */
export async function createOrder(userId: string, input: CreateOrderInput): Promise<PublicOrder> {
  const requestedSkus = input.items.map((item) => item.sku);

  // Resolve every SKU up front, scoped to this user (SKUs are unique per owner).
  const products = await Product.find({ userId, sku: { $in: requestedSkus } });
  const bySku = new Map(products.map((product) => [product.sku, product]));

  const missing = requestedSkus.filter((sku) => !bySku.has(sku));
  if (missing.length > 0) {
    throw ApiError.notFound(`No product found for SKU: ${missing.join(', ')}`);
  }

  // Fulfill sequentially: within a single order this keeps the audit trail in a
  // deterministic order, and there is no cross-item dependency to parallelize.
  const outcomes: ItemOutcome[] = [];
  for (const line of input.items) {
    // Guarded by the `missing` check above, so the product is always present.
    const product = bySku.get(line.sku) as ProductDocument;
    outcomes.push(await fulfillItem(userId, product, line.quantity));
  }

  const totalItemsRequested = outcomes.reduce((sum, o) => sum + o.requestedQty, 0);
  const totalItemsFulfilled = outcomes.reduce((sum, o) => sum + o.fulfilledQty, 0);
  const status = deriveStatus(totalItemsRequested, totalItemsFulfilled);

  const items: IOrderItem[] = outcomes.map((o) => ({
    productId: o.productId,
    sku: o.sku,
    requestedQty: o.requestedQty,
    fulfilledQty: o.fulfilledQty,
    backorderedQty: o.backorderedQty,
  }));

  const order = await createOrderRecord(userId, {
    items,
    status,
    totalItemsRequested,
    totalItemsFulfilled,
  });

  // The stock is already deducted and the order is already persisted, so a
  // failure to write the audit trail must NOT fail the request: a 500 here
  // would tell the client the order failed and invite a retry that
  // double-deducts. Log it and move on — the order itself is the source of
  // truth, and the trail can be reconciled from it if needed.
  try {
    await writeAuditTrail(order.id as string, userId, status, {
      totalItemsRequested,
      totalItemsFulfilled,
      outcomes,
    });
  } catch (error) {
    console.error(`[order] Audit trail failed for order ${order.orderId}:`, error);
  }

  return toPublicOrder(order);
}

/** Persists the order, regenerating the id on the rare unique-index collision. */
async function createOrderRecord(
  userId: string,
  data: {
    items: IOrderItem[];
    status: OrderStatus;
    totalItemsRequested: number;
    totalItemsFulfilled: number;
  },
) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await Order.create({ orderId: generateOrderId(), userId, ...data });
    } catch (error) {
      const isDuplicateOrderId =
        typeof error === 'object' &&
        error !== null &&
        (error as { code?: number }).code === 11000;
      if (isDuplicateOrderId && attempt < 2) continue;
      throw error;
    }
  }
  // Unreachable: the loop either returns or throws.
  throw new ApiError(500, 'Could not generate a unique order id');
}

/**
 * Records the audit trail: one summary entry for the order, one deduction entry
 * per item that moved stock, and one back-order entry per item left short.
 */
async function writeAuditTrail(
  orderId: string,
  userId: string,
  status: OrderStatus,
  summary: { totalItemsRequested: number; totalItemsFulfilled: number; outcomes: ItemOutcome[] },
): Promise<void> {
  const entries: Partial<IAuditLog>[] = [
    {
      orderId: orderId as unknown as IAuditLog['orderId'],
      userId: userId as unknown as IAuditLog['userId'],
      action: 'ORDER_CREATED',
      details: {
        status,
        totalItemsRequested: summary.totalItemsRequested,
        totalItemsFulfilled: summary.totalItemsFulfilled,
      },
    },
  ];

  for (const outcome of summary.outcomes) {
    if (outcome.fulfilledQty > 0) {
      entries.push({
        orderId: orderId as unknown as IAuditLog['orderId'],
        userId: userId as unknown as IAuditLog['userId'],
        action: 'STOCK_DEDUCTED',
        details: {
          sku: outcome.sku,
          requestedQty: outcome.requestedQty,
          deductedQty: outcome.fulfilledQty,
          stockBefore: outcome.stockBefore,
          stockAfter: outcome.stockAfter,
        },
      });
    }

    if (outcome.backorderedQty > 0) {
      entries.push({
        orderId: orderId as unknown as IAuditLog['orderId'],
        userId: userId as unknown as IAuditLog['userId'],
        action: 'ITEM_BACKORDERED',
        details: {
          sku: outcome.sku,
          requestedQty: outcome.requestedQty,
          backorderedQty: outcome.backorderedQty,
          stockBefore: outcome.stockBefore,
          stockAfter: outcome.stockAfter,
        },
      });
    }
  }

  await AuditLog.insertMany(entries, { ordered: true });
}

export async function listOrders(userId: string): Promise<PublicOrder[]> {
  const orders = await Order.find({ userId }).sort('-createdAt');
  return orders.map(toPublicOrder);
}

export async function getOrderWithAudit(
  userId: string,
  id: string,
): Promise<{ order: PublicOrder; auditLog: PublicAuditLog[] }> {
  const order = await Order.findOne({ _id: id, userId });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  // Entries from one order share a millisecond timestamp, so break ties on _id,
  // which is monotonic within a single insertMany — keeps the trail in the
  // order it was written (ORDER_CREATED first, then per-item events).
  const logs = await AuditLog.find({ orderId: order.id, userId }).sort({ timestamp: 1, _id: 1 });

  return { order: toPublicOrder(order), auditLog: logs.map(toPublicAuditLog) };
}
