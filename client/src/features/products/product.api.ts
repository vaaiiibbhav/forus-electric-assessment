import { api, unwrap } from '../../lib/api';
import type { Product, ProductFilters, ProductInput, ProductUpdate } from '../../types';

/** Drops empty filters so the URL stays clean and the server sees no blanks. */
function toParams(filters: ProductFilters): Record<string, string> {
  const params: Record<string, string> = {};

  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.category) params.category = filters.category;
  if (filters.lowStock) params.lowStock = 'true';
  if (filters.sort) params.sort = filters.sort;

  return params;
}

export function listProducts(
  filters: ProductFilters = {},
  signal?: AbortSignal,
): Promise<{ products: Product[]; count: number }> {
  return unwrap(api.get('/products', { params: toParams(filters), signal }));
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { product } = await unwrap<{ product: Product }>(api.post('/products', input));
  return product;
}

export async function updateProduct(id: string, input: ProductUpdate): Promise<Product> {
  const { product } = await unwrap<{ product: Product }>(api.put(`/products/${id}`, input));
  return product;
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`);
}
