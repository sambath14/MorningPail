import { Router } from 'express';
import * as settingsController from '../controllers/settings.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { updateSettingsSchema } from '../validators/settings.validator';

const router = Router();

router.get('/', settingsController.getSettings);
router.patch('/admin', authenticate, authorize('admin'), validate(updateSettingsSchema), settingsController.updateSettings);

export default router;
