import { Router } from 'express';
import * as productController from '../controllers/product.controller.js';
import { protect } from '../middleware/protect.js';
import { validate } from '../middleware/validate.js';
import {
  createProductSchema,
  listProductsSchema,
  productIdSchema,
  updateProductSchema,
} from '../schemas/product.schema.js';

const router = Router();

// Every product route is owner-scoped; there is no public read.
router.use(protect);

router
  .route('/')
  .get(validate(listProductsSchema), productController.listProducts)
  .post(validate(createProductSchema), productController.createProduct);

router
  .route('/:id')
  .get(validate(productIdSchema), productController.getProduct)
  .put(validate(updateProductSchema), productController.updateProduct)
  .delete(validate(productIdSchema), productController.deleteProduct);

export default router;
