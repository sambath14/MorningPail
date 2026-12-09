import { Router } from 'express';
import * as subscriptionController from '../controllers/subscription.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  createSubscriptionSchema,
  skipSubscriptionSchema,
  pauseSubscriptionSchema,
} from '../validators/subscription.validator';

const router = Router();

router.use(authenticate, authorize('customer'));

router.get('/', subscriptionController.getMySubscriptions);
router.get('/:id', subscriptionController.getSubscriptionById);
router.post('/', validate(createSubscriptionSchema), subscriptionController.createSubscription);
router.post('/:id/skip', validate(skipSubscriptionSchema), subscriptionController.skipSubscription);
router.post('/:id/pause', validate(pauseSubscriptionSchema), subscriptionController.pauseSubscription);
router.post('/:id/cancel', subscriptionController.cancelSubscription);

export default router;
