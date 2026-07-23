import { Schema, model, type HydratedDocument, type Model, type Types } from 'mongoose';

/** The three terminal states an order can settle into. */
export const ORDER_STATUSES = ['FULFILLED', 'PARTIALLY_FULFILLED', 'BACKORDERED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** One line of an order, carrying the fulfillment outcome for that SKU. */
export interface IOrderItem {
  productId: Types.ObjectId;
  sku: string;
  requestedQty: number;
  fulfilledQty: number;
  backorderedQty: number;
}

export interface IOrder {
  orderId: string;
  userId: Types.ObjectId;
  items: IOrderItem[];
  status: OrderStatus;
  totalItemsRequested: number;
  totalItemsFulfilled: number;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderDocument = HydratedDocument<IOrder>;
type OrderModel = Model<IOrder>;

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    requestedQty: { type: Number, required: true, min: 1 },
    fulfilledQty: { type: Number, required: true, min: 0 },
    backorderedQty: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder, OrderModel>(
  {
    orderId: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: [(items: IOrderItem[]) => items.length > 0, 'An order must contain at least one item'],
    },
    status: { type: String, enum: ORDER_STATUSES, required: true },
    totalItemsRequested: { type: Number, required: true, min: 0 },
    totalItemsFulfilled: { type: Number, required: true, min: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

export const Order = model<IOrder, OrderModel>('Order', orderSchema);

export interface PublicOrderItem {
  productId: string;
  sku: string;
  requestedQty: number;
  fulfilledQty: number;
  backorderedQty: number;
}

export interface PublicOrder {
  id: string;
  orderId: string;
  status: OrderStatus;
  items: PublicOrderItem[];
  totalItemsRequested: number;
  totalItemsFulfilled: number;
  totalItemsBackordered: number;
  createdAt: Date;
}

export function toPublicOrder(order: OrderDocument): PublicOrder {
  const items = order.items.map((item) => ({
    productId: item.productId.toString(),
    sku: item.sku,
    requestedQty: item.requestedQty,
    fulfilledQty: item.fulfilledQty,
    backorderedQty: item.backorderedQty,
  }));

  return {
    id: order.id as string,
    orderId: order.orderId,
    status: order.status,
    items,
    totalItemsRequested: order.totalItemsRequested,
    totalItemsFulfilled: order.totalItemsFulfilled,
    totalItemsBackordered: order.totalItemsRequested - order.totalItemsFulfilled,
    createdAt: order.createdAt,
  };
}
