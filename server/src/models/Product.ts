import { Schema, model, type HydratedDocument, type Model, type Types } from 'mongoose';

/** Stored shape of a product document. */
export interface IProduct {
  sku: string;
  name: string;
  quantity: number;
  category: string;
  lowStockThreshold: number;
  userId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type ProductDocument = HydratedDocument<IProduct>;
type ProductModel = Model<IProduct>;

const productSchema = new Schema<IProduct, ProductModel>(
  {
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      trim: true,
      uppercase: true,
      maxlength: [40, 'SKU must be at most 40 characters'],
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [120, 'Product name must be at most 120 characters'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [60, 'Category must be at most 60 characters'],
    },
    lowStockThreshold: {
      type: Number,
      default: 10,
      min: [0, 'Low stock threshold cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Low stock threshold must be a whole number',
      },
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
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

/**
 * SKUs are unique *per owner*, not globally — two users may each stock SKU-001.
 * Violating this surfaces as a Mongo 11000, which the error handler maps to 409.
 */
productSchema.index({ userId: 1, sku: 1 }, { unique: true });

/** Keeps the category filter off a collection scan as the catalogue grows. */
productSchema.index({ userId: 1, category: 1 });

export const Product = model<IProduct, ProductModel>('Product', productSchema);

/** The shape of a product as sent to clients. */
export interface PublicProduct {
  id: string;
  sku: string;
  name: string;
  quantity: number;
  category: string;
  lowStockThreshold: number;
  createdAt: Date;
  updatedAt: Date;
}

export function toPublicProduct(product: ProductDocument): PublicProduct {
  return {
    id: product.id as string,
    sku: product.sku,
    name: product.name,
    quantity: product.quantity,
    category: product.category,
    lowStockThreshold: product.lowStockThreshold,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
