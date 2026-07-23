import { Schema, model, type HydratedDocument, type Model, type Types } from 'mongoose';

/**
 * The recorded events. `ORDER_CREATED` is the order-level summary; the others
 * are per-item and carry the before/after stock levels that prove the deduction
 * was applied atomically.
 */
export const AUDIT_ACTIONS = ['ORDER_CREATED', 'STOCK_DEDUCTED', 'ITEM_BACKORDERED'] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/**
 * Structured detail for one audit event. Every field is optional because the
 * meaningful set differs by action — a deduction records stock movement, the
 * order summary records totals — but the shape is fixed rather than free JSON
 * so consumers can rely on it.
 */
export interface AuditDetails {
  sku?: string;
  requestedQty?: number;
  stockBefore?: number;
  stockAfter?: number;
  deductedQty?: number;
  backorderedQty?: number;
  status?: string;
  totalItemsRequested?: number;
  totalItemsFulfilled?: number;
}

export interface IAuditLog {
  orderId: Types.ObjectId;
  userId: Types.ObjectId;
  action: AuditAction;
  details: AuditDetails;
  timestamp: Date;
}

export type AuditLogDocument = HydratedDocument<IAuditLog>;
type AuditLogModel = Model<IAuditLog>;

const auditDetailsSchema = new Schema<AuditDetails>(
  {
    sku: String,
    requestedQty: Number,
    stockBefore: Number,
    stockAfter: Number,
    deductedQty: Number,
    backorderedQty: Number,
    status: String,
    totalItemsRequested: Number,
    totalItemsFulfilled: Number,
  },
  { _id: false },
);

const auditLogSchema = new Schema<IAuditLog, AuditLogModel>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    details: { type: auditDetailsSchema, required: true, default: {} },
    // Explicit timestamp rather than schema timestamps: audit entries are
    // written in a known order and read back in that order.
    timestamp: { type: Date, required: true, default: () => new Date() },
  },
  {
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

export const AuditLog = model<IAuditLog, AuditLogModel>('AuditLog', auditLogSchema);

export interface PublicAuditLog {
  id: string;
  action: AuditAction;
  details: AuditDetails;
  timestamp: Date;
}

export function toPublicAuditLog(log: AuditLogDocument): PublicAuditLog {
  return {
    id: log.id as string,
    action: log.action,
    details: log.details,
    timestamp: log.timestamp,
  };
}
