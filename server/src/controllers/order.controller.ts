import type { Request, Response } from 'express';
import { requireUser } from '../middleware/protect.js';
import { validatedBody, validatedParams } from '../middleware/validate.js';
import type { CreateOrderInput } from '../schemas/order.schema.js';
import * as orderService from '../services/order.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

interface IdParams {
  id: string;
}

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.createOrder(
    requireUser(req).id as string,
    validatedBody<CreateOrderInput>(req),
  );
  res.status(201).json({ success: true, data: { order } });
});

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const orders = await orderService.listOrders(requireUser(req).id as string);
  res.status(200).json({ success: true, data: { orders, count: orders.length } });
});

export const getOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await orderService.getOrderWithAudit(
    requireUser(req).id as string,
    validatedParams<IdParams>(req).id,
  );
  res.status(200).json({ success: true, data: result });
});
