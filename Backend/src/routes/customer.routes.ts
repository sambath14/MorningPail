import { Router } from 'express';
import * as customerController from '../controllers/customer.controller';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { updateCustomerLocationSchema } from '../validators/admin.validator';

const router = Router();

router.use(authenticate, authorize('customer'));

router.get('/profile', customerController.getProfile);
router.patch('/profile', validate(customerController.updateProfileSchema), customerController.updateProfile);
router.patch('/location', validate(updateCustomerLocationSchema), authController.updateMyLocation);
router.get('/calendar', customerController.getCalendar);
router.get('/notifications', customerController.getNotifications);
router.post('/notifications/read', validate(customerController.markReadSchema), customerController.markNotificationsRead);
router.get('/complaints', customerController.listCustomerComplaints);
router.post('/complaints', validate(customerController.createComplaintSchema), customerController.createCustomerComplaint);

export default router;
