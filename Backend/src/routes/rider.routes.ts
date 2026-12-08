import { Router } from 'express';
import * as riderController from '../controllers/rider.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { riderSyncSchema } from '../validators/rider.validator';

const router = Router();

router.get('/rider/route', authenticate, authorize('rider'), riderController.getRoute);
router.post(
  '/rider/sync',
  authenticate,
  authorize('rider'),
  validate(riderSyncSchema),
  riderController.syncActions
);
router.post('/internal/jobs/tick', riderController.tickJobs);

export default router;
