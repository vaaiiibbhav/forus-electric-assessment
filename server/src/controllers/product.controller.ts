import type { Request, Response } from 'express';
import { requireUser } from '../middleware/protect.js';
import { validatedBody, validatedParams, validatedQuery } from '../middleware/validate.js';
import type {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from '../schemas/product.schema.js';
import * as productService from '../services/product.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

interface IdParams {
  id: string;
}

export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const products = await productService.listProducts(
    requireUser(req).id as string,
    validatedQuery<ListProductsQuery>(req),
  );
  res.status(200).json({ success: true, data: { products, count: products.length } });
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.getProduct(
    requireUser(req).id as string,
    validatedParams<IdParams>(req).id,
  );
  res.status(200).json({ success: true, data: { product } });
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.createProduct(
    requireUser(req).id as string,
    validatedBody<CreateProductInput>(req),
  );
  res.status(201).json({ success: true, data: { product } });
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.updateProduct(
    requireUser(req).id as string,
    validatedParams<IdParams>(req).id,
    validatedBody<UpdateProductInput>(req),
  );
  res.status(200).json({ success: true, data: { product } });
});

export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  await productService.deleteProduct(
    requireUser(req).id as string,
    validatedParams<IdParams>(req).id,
  );
  res.status(204).send();
});
