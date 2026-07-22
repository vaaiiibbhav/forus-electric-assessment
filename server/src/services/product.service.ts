import type { FilterQuery } from 'mongoose';
import { Product, toPublicProduct, type IProduct, type PublicProduct } from '../models/Product.js';
import type {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from '../schemas/product.schema.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Escapes user input before it becomes part of a RegExp, so a search for
 * "(" is a literal search rather than an invalid-pattern crash — and a search
 * for ".*" cannot be used to force an expensive scan.
 */
function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Every query in this module is scoped by `userId`. That single rule is what
 * keeps one user's inventory invisible to another; there is no code path that
 * reads a product without it.
 */
function buildFilter(userId: string, query: ListProductsQuery): FilterQuery<IProduct> {
  const filter: FilterQuery<IProduct> = { userId };

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { sku: pattern }];
  }

  if (query.category) {
    filter.category = query.category;
  }

  if (query.lowStock === 'true') {
    // Compares two fields on the same document, so it needs $expr.
    filter.$expr = { $lte: ['$quantity', '$lowStockThreshold'] };
  }

  return filter;
}

export async function listProducts(
  userId: string,
  query: ListProductsQuery,
): Promise<PublicProduct[]> {
  const products = await Product.find(buildFilter(userId, query)).sort(query.sort);
  return products.map(toPublicProduct);
}

export async function getProduct(userId: string, id: string): Promise<PublicProduct> {
  const product = await Product.findOne({ _id: id, userId });

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  return toPublicProduct(product);
}

export async function createProduct(
  userId: string,
  input: CreateProductInput,
): Promise<PublicProduct> {
  const product = await Product.create({ ...input, userId });
  return toPublicProduct(product);
}

export async function updateProduct(
  userId: string,
  id: string,
  input: UpdateProductInput,
): Promise<PublicProduct> {
  // findOne + save (rather than findOneAndUpdate) so schema validators and any
  // future middleware run on the update path exactly as they do on create.
  const product = await Product.findOne({ _id: id, userId });

  // A product owned by someone else is reported as missing, not forbidden —
  // a 403 would confirm that the id exists.
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  product.set(input);
  await product.save();

  return toPublicProduct(product);
}

export async function deleteProduct(userId: string, id: string): Promise<void> {
  const result = await Product.deleteOne({ _id: id, userId });

  if (result.deletedCount === 0) {
    throw ApiError.notFound('Product not found');
  }
}
