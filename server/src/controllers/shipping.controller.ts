import type { Request, Response } from 'express';
import { requireUser } from '../middleware/protect.js';
import { validatedBody } from '../middleware/validate.js';
import type { CreateQuoteInput } from '../schemas/shipping.schema.js';
import * as shippingService from '../services/shipping.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createQuote = asyncHandler(async (req: Request, res: Response) => {
  const quote = await shippingService.createShippingQuote(
    requireUser(req).id as string,
    validatedBody<CreateQuoteInput>(req),
  );
  res.status(200).json({ success: true, data: { quote } });
});
