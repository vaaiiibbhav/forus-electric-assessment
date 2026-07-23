import { Router } from 'express';
import * as shippingController from '../controllers/shipping.controller.js';
import { protect } from '../middleware/protect.js';
import { validate } from '../middleware/validate.js';
import { createQuoteSchema } from '../schemas/shipping.schema.js';

const router = Router();

router.use(protect);

// Read-only calculation — no resource is created, so this is a POST for the
// request-body payload, not a REST "create".
router.post('/quote', validate(createQuoteSchema), shippingController.createQuote);

export default router;
