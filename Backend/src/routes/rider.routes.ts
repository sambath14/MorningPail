import { Router } from 'express';
import * as riderController from '../controllers/rider.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  riderSyncSchema,
  riderDeliveredSchema,
  riderNotDeliveredSchema,
  riderRouteOrderSchema,
} from '../validators/rider.validator';
import { createComplaintSchema } from '../controllers/customer.controller';

const router = Router();

router.get('/rider/route', authenticate, authorize('rider'), riderController.getRoute);
router.put(
  '/rider/route/order',
  authenticate,
  authorize('rider'),
  validate(riderRouteOrderSchema),
  riderController.updateRouteOrder
);
router.patch(
  '/rider/stops/reorder',
  authenticate,
  authorize('rider'),
  validate(riderRouteOrderSchema),
  riderController.updateRouteOrder
);
router.get('/rider/progress', authenticate, authorize('rider'), riderController.getProgress);
router.get('/rider/profile', authenticate, authorize('rider'), riderController.getProfile);
router.patch('/rider/profile', authenticate, authorize('rider'), riderController.updateProfile);
router.post(
  '/rider/stops/:deliveryId/delivered',
  authenticate,
  authorize('rider'),
  validate(riderDeliveredSchema),
  riderController.markStopDelivered
);
router.post(
  '/rider/stops/:deliveryId/not-delivered',
  authenticate,
  authorize('rider'),
  validate(riderNotDeliveredSchema),
  riderController.markStopNotDelivered
);
router.post(
  '/rider/sync',
  authenticate,
  authorize('rider'),
  validate(riderSyncSchema),
  riderController.syncActions
);
router.post(
  '/rider/stops/:stopId/bottle-pickup',
  authenticate,
  authorize('rider'),
  riderController.confirmBottlePickup
);
router.post(
  '/rider/bottle-pickups/:id/confirm',
  authenticate,
  authorize('rider'),
  riderController.confirmBottlePickupById
);
router.get('/rider/complaints', authenticate, authorize('rider'), riderController.listRiderComplaints);
router.post(
  '/rider/complaints',
  authenticate,
  authorize('rider'),
  validate(createComplaintSchema),
  riderController.createRiderComplaint
);
router.post('/internal/jobs/tick', riderController.tickJobs);

export default router;
