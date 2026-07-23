import { z } from 'zod';

export const createQuoteSchema = z.object({
  body: z.object({
    orderId: z
      .string({ error: 'Order id is required' })
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid order id'),
    destinationPincode: z
      .string({ error: 'Destination pincode is required' })
      .trim()
      .regex(/^[1-9][0-9]{5}$/, 'Destination pincode must be a 6-digit Indian pincode'),
  }),
});

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>['body'];
