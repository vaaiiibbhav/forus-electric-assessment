import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestUser, setupTestDb, testApp, type TestUser } from './helpers/setup.js';

setupTestDb();

let app: Express;
let user: TestUser;

beforeAll(() => {
  app = testApp();
});

beforeEach(async () => {
  user = await createTestUser(app);
});

interface ProductSeed {
  sku: string;
  name?: string;
  quantity: number;
  category?: string;
  lowStockThreshold?: number;
}

/** Seeds a product owned by `as` and returns the created resource. */
async function addProduct(as: TestUser, seed: ProductSeed) {
  const res = await request(app)
    .post('/api/products')
    .set(...as.authHeader)
    .send({
      name: seed.name ?? `Product ${seed.sku}`,
      category: seed.category ?? 'Electronics',
      lowStockThreshold: seed.lowStockThreshold ?? 10,
      ...seed,
    })
    .expect(201);

  return res.body.data.product as { id: string; sku: string; quantity: number };
}

/** Current stock for a SKU owned by `as`. */
async function stockOf(as: TestUser, sku: string): Promise<number> {
  const res = await request(app)
    .get(`/api/products?search=${encodeURIComponent(sku)}`)
    .set(...as.authHeader)
    .expect(200);
  return res.body.data.products[0].quantity as number;
}

function placeOrder(as: TestUser, items: { sku: string; quantity: number }[]) {
  return request(app)
    .post('/api/orders')
    .set(...as.authHeader)
    .send({ items });
}

describe('authentication guard', () => {
  it('rejects placing an order without a token', async () => {
    await request(app).post('/api/orders').send({ items: [{ sku: 'X', quantity: 1 }] }).expect(401);
  });

  it('rejects listing orders without a token', async () => {
    await request(app).get('/api/orders').expect(401);
  });
});

describe('POST /api/orders — validation', () => {
  it('rejects an empty item list', async () => {
    const res = await placeOrder(user, []).expect(400);
    expect(res.body.message).toBe('Validation failed');
  });

  it('rejects a quantity below 1', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const res = await placeOrder(user, [{ sku: 'A-1', quantity: 0 }]).expect(400);
    expect(res.body.errors.some((e: { message: string }) => /at least 1/.test(e.message))).toBe(true);
  });

  it('rejects a fractional quantity', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    await placeOrder(user, [{ sku: 'A-1', quantity: 2.5 }]).expect(400);
  });

  it('rejects the same SKU appearing twice', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 10 });
    const res = await placeOrder(user, [
      { sku: 'A-1', quantity: 1 },
      { sku: 'A-1', quantity: 2 },
    ]).expect(400);
    expect(res.body.errors.some((e: { message: string }) => /only once/.test(e.message))).toBe(true);
  });

  it('returns 404 when a SKU does not exist', async () => {
    const res = await placeOrder(user, [{ sku: 'GHOST', quantity: 1 }]).expect(404);
    expect(res.body.message).toContain('GHOST');
  });
});

describe('POST /api/orders — fulfillment logic', () => {
  it('fully fulfills when stock is sufficient and deducts atomically', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 50 });

    const res = await placeOrder(user, [{ sku: 'A-1', quantity: 10 }]).expect(201);
    const { order } = res.body.data;

    expect(order.status).toBe('FULFILLED');
    expect(order.orderId).toMatch(/^ORD-[0-9A-F]{8}$/);
    expect(order.items[0]).toMatchObject({ sku: 'A-1', requestedQty: 10, fulfilledQty: 10, backorderedQty: 0 });
    expect(order.totalItemsFulfilled).toBe(10);
    expect(order.totalItemsBackordered).toBe(0);
    expect(await stockOf(user, 'A-1')).toBe(40);
  });

  it('partially fulfills when stock is insufficient and drains it to zero', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 5 });

    const res = await placeOrder(user, [{ sku: 'A-1', quantity: 10 }]).expect(201);
    const { order } = res.body.data;

    expect(order.status).toBe('PARTIALLY_FULFILLED');
    expect(order.items[0]).toMatchObject({ requestedQty: 10, fulfilledQty: 5, backorderedQty: 5 });
    expect(await stockOf(user, 'A-1')).toBe(0);
  });

  it('backorders the whole line when stock is zero', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 0 });

    const res = await placeOrder(user, [{ sku: 'A-1', quantity: 10 }]).expect(201);
    const { order } = res.body.data;

    expect(order.status).toBe('BACKORDERED');
    expect(order.items[0]).toMatchObject({ fulfilledQty: 0, backorderedQty: 10 });
    expect(await stockOf(user, 'A-1')).toBe(0);
  });

  it('fully fulfills when stock exactly equals the request (the >= / < boundary)', async () => {
    // Exercises the seam between the full ($gte) and partial ($lt) guards — the
    // most likely spot for an off-by-one.
    await addProduct(user, { sku: 'EXACT', quantity: 10 });

    const res = await placeOrder(user, [{ sku: 'EXACT', quantity: 10 }]).expect(201);
    expect(res.body.data.order.status).toBe('FULFILLED');
    expect(res.body.data.order.items[0]).toMatchObject({ fulfilledQty: 10, backorderedQty: 0 });
    expect(await stockOf(user, 'EXACT')).toBe(0);
  });

  it('partially fulfills when the request is exactly one over stock', async () => {
    await addProduct(user, { sku: 'OVER', quantity: 10 });

    const res = await placeOrder(user, [{ sku: 'OVER', quantity: 11 }]).expect(201);
    expect(res.body.data.order.status).toBe('PARTIALLY_FULFILLED');
    expect(res.body.data.order.items[0]).toMatchObject({ fulfilledQty: 10, backorderedQty: 1 });
    expect(await stockOf(user, 'OVER')).toBe(0);
  });

  it('handles a mixed multi-item order and reports partial overall', async () => {
    await addProduct(user, { sku: 'FULL', quantity: 50 });
    await addProduct(user, { sku: 'PART', quantity: 3 });
    await addProduct(user, { sku: 'ZERO', quantity: 0 });

    const res = await placeOrder(user, [
      { sku: 'FULL', quantity: 10 },
      { sku: 'PART', quantity: 10 },
      { sku: 'ZERO', quantity: 5 },
    ]).expect(201);
    const { order } = res.body.data;

    expect(order.status).toBe('PARTIALLY_FULFILLED');
    expect(order.totalItemsRequested).toBe(25);
    expect(order.totalItemsFulfilled).toBe(13); // 10 + 3 + 0
    expect(order.totalItemsBackordered).toBe(12); // 0 + 7 + 5

    const byItem = Object.fromEntries(order.items.map((i: { sku: string }) => [i.sku, i]));
    expect(byItem.FULL).toMatchObject({ fulfilledQty: 10, backorderedQty: 0 });
    expect(byItem.PART).toMatchObject({ fulfilledQty: 3, backorderedQty: 7 });
    expect(byItem.ZERO).toMatchObject({ fulfilledQty: 0, backorderedQty: 5 });
  });

  it('normalizes a lowercase SKU to match stored stock', async () => {
    await addProduct(user, { sku: 'MixEd-1', quantity: 20 });

    const res = await placeOrder(user, [{ sku: 'mixed-1', quantity: 5 }]).expect(201);
    expect(res.body.data.order.status).toBe('FULFILLED');
    expect(res.body.data.order.items[0].sku).toBe('MIXED-1');
  });
});

describe('audit trail', () => {
  it('records an order summary plus a deduction entry with before/after stock', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 50 });
    const created = await placeOrder(user, [{ sku: 'A-1', quantity: 10 }]).expect(201);
    const orderMongoId = created.body.data.order.id;

    const res = await request(app)
      .get(`/api/orders/${orderMongoId}`)
      .set(...user.authHeader)
      .expect(200);

    const { auditLog } = res.body.data;
    const actions = auditLog.map((entry: { action: string }) => entry.action);
    expect(actions).toContain('ORDER_CREATED');
    expect(actions).toContain('STOCK_DEDUCTED');

    const deduction = auditLog.find((entry: { action: string }) => entry.action === 'STOCK_DEDUCTED');
    expect(deduction.details).toMatchObject({
      sku: 'A-1',
      deductedQty: 10,
      stockBefore: 50,
      stockAfter: 40,
    });
  });

  it('emits exactly ORDER_CREATED then STOCK_DEDUCTED for a clean full line — no stray backorder', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 50 });
    const created = await placeOrder(user, [{ sku: 'A-1', quantity: 10 }]).expect(201);

    const res = await request(app)
      .get(`/api/orders/${created.body.data.order.id}`)
      .set(...user.authHeader)
      .expect(200);

    // Exact set and order — catches both a missing entry and a spurious one.
    const actions = res.body.data.auditLog.map((entry: { action: string }) => entry.action);
    expect(actions).toEqual(['ORDER_CREATED', 'STOCK_DEDUCTED']);
  });

  it('records both a deduction and a backorder entry for a partially-filled line', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 4 });
    const created = await placeOrder(user, [{ sku: 'A-1', quantity: 10 }]).expect(201);

    const res = await request(app)
      .get(`/api/orders/${created.body.data.order.id}`)
      .set(...user.authHeader)
      .expect(200);

    const { auditLog } = res.body.data;
    const deduction = auditLog.find((e: { action: string }) => e.action === 'STOCK_DEDUCTED');
    const backorder = auditLog.find((e: { action: string }) => e.action === 'ITEM_BACKORDERED');

    expect(deduction.details).toMatchObject({ sku: 'A-1', deductedQty: 4, stockBefore: 4, stockAfter: 0 });
    expect(backorder.details).toMatchObject({ sku: 'A-1', backorderedQty: 6, stockBefore: 4, stockAfter: 0 });
  });

  it('records a backorder entry when a line falls short', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 0 });
    const created = await placeOrder(user, [{ sku: 'A-1', quantity: 4 }]).expect(201);

    const res = await request(app)
      .get(`/api/orders/${created.body.data.order.id}`)
      .set(...user.authHeader)
      .expect(200);

    const backorder = res.body.data.auditLog.find(
      (entry: { action: string }) => entry.action === 'ITEM_BACKORDERED',
    );
    expect(backorder.details).toMatchObject({ sku: 'A-1', backorderedQty: 4 });
  });
});

describe('GET /api/orders — history and isolation', () => {
  it('lists the user’s orders newest first', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 100 });
    await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]).expect(201);
    await placeOrder(user, [{ sku: 'A-1', quantity: 2 }]).expect(201);

    const res = await request(app).get('/api/orders').set(...user.authHeader).expect(200);
    expect(res.body.data.count).toBe(2);
    // Newest first: the second order (qty 2) leads.
    expect(res.body.data.orders[0].items[0].requestedQty).toBe(2);
  });

  it('never shows one user the orders of another', async () => {
    await addProduct(user, { sku: 'A-1', quantity: 100 });
    const created = await placeOrder(user, [{ sku: 'A-1', quantity: 1 }]).expect(201);

    const other = await createTestUser(app);
    const list = await request(app).get('/api/orders').set(...other.authHeader).expect(200);
    expect(list.body.data.count).toBe(0);

    // ...and cannot reach it by id either.
    await request(app)
      .get(`/api/orders/${created.body.data.order.id}`)
      .set(...other.authHeader)
      .expect(404);
  });
});

describe('concurrency — no overselling', () => {
  it('never oversells when many orders race for the same SKU (even split)', async () => {
    const initialStock = 100;
    await addProduct(user, { sku: 'RACE', quantity: initialStock });

    // 20 concurrent orders, each wanting 10 → 200 requested against 100 in stock.
    const orders = await Promise.all(
      Array.from({ length: 20 }, () => placeOrder(user, [{ sku: 'RACE', quantity: 10 }])),
    );

    for (const res of orders) {
      expect(res.status).toBe(201);
      const item = res.body.data.order.items[0];
      expect(item.fulfilledQty + item.backorderedQty).toBe(item.requestedQty);
      expect(item.fulfilledQty).toBeLessThanOrEqual(item.requestedQty);
    }

    const totalFulfilled = orders.reduce((sum, res) => sum + res.body.data.order.totalItemsFulfilled, 0);
    const finalStock = await stockOf(user, 'RACE');

    expect(finalStock).toBe(0); // demand exceeded supply
    expect(finalStock).toBeGreaterThanOrEqual(0); // never negative
    expect(totalFulfilled).toBe(initialStock); // exactly the stock, no more
    // Conservation: everything fulfilled came out of the shelf.
    expect(totalFulfilled + finalStock).toBe(initialStock);
  });

  it('never oversells when the race forces a partial split (uneven)', async () => {
    const initialStock = 23;
    await addProduct(user, { sku: 'RACE', quantity: initialStock });

    // 10 concurrent orders of 5 → 50 requested; 23 available forces one partial.
    const orders = await Promise.all(
      Array.from({ length: 10 }, () => placeOrder(user, [{ sku: 'RACE', quantity: 5 }])),
    );

    const totalFulfilled = orders.reduce((sum, res) => sum + res.body.data.order.totalItemsFulfilled, 0);
    const finalStock = await stockOf(user, 'RACE');

    expect(finalStock).toBe(0);
    expect(totalFulfilled).toBe(initialStock); // exactly 23, never 24+
  });

  it('holds per-SKU conservation when multi-item orders race on two shared SKUs', async () => {
    await addProduct(user, { sku: 'MA', quantity: 23 });
    await addProduct(user, { sku: 'MB', quantity: 23 });

    // Each order draws on BOTH SKUs at once, so both documents are contended.
    const orders = await Promise.all(
      Array.from({ length: 10 }, () =>
        placeOrder(user, [
          { sku: 'MA', quantity: 5 },
          { sku: 'MB', quantity: 5 },
        ]),
      ),
    );

    const fulfilledFor = (sku: string) =>
      orders.reduce((sum, res) => {
        const item = res.body.data.order.items.find((i: { sku: string }) => i.sku === sku);
        return sum + item.fulfilledQty;
      }, 0);

    // Each SKU conserves independently: nothing bleeds from one document to the other.
    expect(await stockOf(user, 'MA')).toBe(0);
    expect(await stockOf(user, 'MB')).toBe(0);
    expect(fulfilledFor('MA')).toBe(23);
    expect(fulfilledFor('MB')).toBe(23);
  });
});
