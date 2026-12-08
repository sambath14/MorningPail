import { Router } from 'express';
import * as orderController from '../controllers/order.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';

const router = Router();

router.use(authenticate, authorize('customer'));

router.get('/', orderController.getMyOrders);
router.post('/:id/cancel', orderController.cancelOrder);

export default router;
