import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { adminLoginSchema, otpLoginSchema, createRiderSchema } from '../validators/auth.validator';
import { updateCustomerLocationSchema } from '../validators/admin.validator';

const router = Router();

router.post('/admin/login', validate(adminLoginSchema), authController.adminLogin);
router.post('/login', validate(otpLoginSchema), authController.otpLogin);
router.post('/logout', authenticate, validate(authController.logoutSchema), authController.logout);
router.get('/me', authenticate, authController.getMe);
router.patch('/location', authenticate, authorize('customer'), validate(updateCustomerLocationSchema), authController.updateMyLocation);
router.post('/admin/riders', authenticate, authorize('admin'), validate(createRiderSchema), authController.createRider);

export default router;
