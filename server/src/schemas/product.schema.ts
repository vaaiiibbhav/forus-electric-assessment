import { z } from 'zod';

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid product id');

const quantity = z
  .number({ error: 'Quantity is required' })
  .int('Quantity must be a whole number')
  .min(0, 'Quantity cannot be negative')
  .max(1_000_000, 'Quantity must be at most 1,000,000');

const lowStockThreshold = z
  .number({ error: 'Low stock threshold must be a number' })
  .int('Low stock threshold must be a whole number')
  .min(0, 'Low stock threshold cannot be negative')
  .max(1_000_000, 'Low stock threshold must be at most 1,000,000');

/** Physical attributes feeding the shipping engine's volumetric-weight formula. */
const weightKg = z
  .number({ error: 'Weight must be a number' })
  .positive('Weight must be greater than 0')
  .max(10_000, 'Weight must be at most 10,000 kg');

const dimensionCm = (label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .positive(`${label} must be greater than 0`)
    .max(1_000, `${label} must be at most 1,000 cm`);

/**
 * Field definitions with no defaults applied. `.partial()` does *not* strip a
 * `.default()`, so a shared base schema would make every PUT silently reset
 * lowStockThreshold to 10. Create and update therefore derive from this
 * separately, and only create attaches the default.
 */
const productFields = {
  sku: z
    .string({ error: 'SKU is required' })
    .trim()
    .min(1, 'SKU is required')
    .max(40, 'SKU must be at most 40 characters'),
  name: z
    .string({ error: 'Product name is required' })
    .trim()
    .min(1, 'Product name is required')
    .max(120, 'Product name must be at most 120 characters'),
  quantity,
  category: z
    .string({ error: 'Category is required' })
    .trim()
    .min(1, 'Category is required')
    .max(60, 'Category must be at most 60 characters'),
  lowStockThreshold,
  weightKg,
  lengthCm: dimensionCm('Length'),
  widthCm: dimensionCm('Width'),
  heightCm: dimensionCm('Height'),
};

export const createProductSchema = z.object({
  body: z.object({
    ...productFields,
    lowStockThreshold: lowStockThreshold.default(10),
    weightKg: weightKg.default(0.5),
    lengthCm: dimensionCm('Length').default(10),
    widthCm: dimensionCm('Width').default(10),
    heightCm: dimensionCm('Height').default(10),
  }),
});

/**
 * Every field optional so a stock adjustment can PUT `{ quantity: 5 }` alone.
 * At least one field must be present — an empty body is a client bug, and
 * omitted fields are left untouched rather than reset.
 */
export const updateProductSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object(productFields)
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

export const productIdSchema = z.object({
  params: z.object({ id: objectId }),
});

export const listProductsSchema = z.object({
  query: z.object({
    search: z.string().trim().max(120).optional(),
    category: z.string().trim().max(60).optional(),
    lowStock: z
      .enum(['true', 'false'], { error: "lowStock must be 'true' or 'false'" })
      .optional(),
    sort: z
      .enum(['name', '-name', 'quantity', '-quantity', 'createdAt', '-createdAt'], {
        error: 'sort must be one of: name, quantity, createdAt (prefix with - to reverse)',
      })
      .default('-createdAt'),
  }),
});

export type CreateProductInput = z.infer<typeof createProductSchema>['body'];
export type UpdateProductInput = z.infer<typeof updateProductSchema>['body'];
export type ListProductsQuery = z.infer<typeof listProductsSchema>['query'];
