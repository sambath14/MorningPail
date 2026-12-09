import { Router } from 'express';
import * as checkoutController from '../controllers/checkout.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  cartPreviewSchema,
  createOrderSchema,
  verifyPaymentSchema,
} from '../validators/checkout.validator';

const router = Router();

router.post(
  '/cart/preview',
  authenticate,
  authorize('customer'),
  validate(cartPreviewSchema),
  checkoutController.previewOrder
);
router.post(
  '/checkout/preview',
  authenticate,
  authorize('customer'),
  validate(cartPreviewSchema),
  checkoutController.previewOrder
);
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
router.get(
  '/checkout/status/:paymentId',
  authenticate,
  authorize('customer'),
  checkoutController.getCheckoutStatus
);
router.post('/webhooks/razorpay', checkoutController.razorpayWebhook);
router.get('/offers', checkoutController.getOffers);
router.get('/streak', authenticate, authorize('customer'), checkoutController.getStreak);

export default router;
