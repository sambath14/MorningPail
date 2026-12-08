import { Router } from 'express';
import * as checkoutController from '../controllers/checkout.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { createOrderSchema, verifyPaymentSchema } from '../validators/checkout.validator';

const router = Router();

router.post(
  '/checkout/create-order',
  authenticate,
  authorize('customer'),
  validate(createOrderSchema),
  checkoutController.createOrder
);
router.post(
  '/checkout/verify',
  authenticate,
  authorize('customer'),
  validate(verifyPaymentSchema),
  checkoutController.verifyPayment
);
router.post('/webhooks/razorpay', checkoutController.razorpayWebhook);
router.get('/offers', checkoutController.getOffers);
router.get('/streak', authenticate, authorize('customer'), checkoutController.getStreak);

export default router;
