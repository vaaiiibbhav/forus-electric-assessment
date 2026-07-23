import { z } from 'zod';

const orderLine = z.object({
  sku: z
    .string({ error: 'SKU is required' })
    .trim()
    .toUpperCase()
    .min(1, 'SKU is required')
    .max(40, 'SKU must be at most 40 characters'),
  quantity: z
    .number({ error: 'Quantity is required' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(1_000_000, 'Quantity must be at most 1,000,000'),
});

export const createOrderSchema = z.object({
  body: z.object({
    items: z
      .array(orderLine)
      .min(1, 'An order must contain at least one item')
      .max(100, 'An order can contain at most 100 items')
      // A repeated SKU makes fulfillment ambiguous — which line gets the stock?
      // Reject it here so the engine only ever sees one line per SKU.
      .refine(
        (items) => new Set(items.map((item) => item.sku)).size === items.length,
        'Each SKU may appear only once per order',
      ),
  }),
});

export const orderIdSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid order id'),
  }),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>['body'];
export type OrderLineInput = z.infer<typeof orderLine>;
