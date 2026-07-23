import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { protect } from '../middleware/protect.js';
import { validate } from '../middleware/validate.js';
import { createOrderSchema, orderIdSchema } from '../schemas/order.schema.js';

const router = Router();

// Orders are always owner-scoped; there is no public access.
router.use(protect);

router
  .route('/')
  .get(orderController.listOrders)
  .post(validate(createOrderSchema), orderController.createOrder);

router.get('/:id', validate(orderIdSchema), orderController.getOrder);

export default router;
