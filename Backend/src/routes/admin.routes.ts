import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import * as adminController from '../controllers/admin.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { adminLoginSchema } from '../validators/auth.validator';
import { createProductSchema, updateProductSchema } from '../validators/product.validator';
import {
  adminWalletSchema,
  updateCustomerLocationSchema,
  assignRiderSchema,
  addRiderSchema,
  updateRouteOrderSchema,
  createOfferSchema,
  updateOfferSchema,
  putSettingsSchema,
  resolveComplaintSchema,
  updateOrderDeliveryDateSchema,
  bulkUpdateOrderDeliveryDateSchema,
} from '../validators/admin.validator';

const router = Router();

// Admin Auth
router.post('/auth/login', validate(adminLoginSchema), authController.adminLogin);

// Protected Admin Routes
router.use(authenticate, authorize('admin'));

router.get('/dashboard', adminController.getDashboard);
router.get('/demand/tomorrow', adminController.getTomorrowDemand);

// Customers
router.get('/customers', adminController.listCustomers);
router.get('/customers/:id', adminController.getCustomerDetails);
router.get('/customers/:id/ledger', adminController.getCustomerLedger);
router.get('/customers/:id/payments', adminController.getCustomerPayments);
router.post('/customers/:id/wallet', validate(adminWalletSchema), adminController.adjustCustomerWallet);
router.patch('/customers/:id/location', validate(updateCustomerLocationSchema), adminController.updateCustomerLocation);
router.patch('/customers/:id/rider', validate(assignRiderSchema), adminController.assignRider);

// Riders
router.get('/riders', adminController.listRiders);
router.get('/riders/:id', adminController.getRiderDetails);
router.post('/riders', validate(addRiderSchema), adminController.addRider);
router.patch('/riders/:id/route-order', validate(updateRouteOrderSchema), adminController.updateRouteOrder);

// Products
router.get('/products', adminController.listProducts);
router.get('/products/:id', adminController.getProduct);
router.post('/products', validate(createProductSchema), adminController.createProduct);
router.patch('/products/:id', validate(updateProductSchema), adminController.updateProduct);
router.delete('/products/:id', adminController.deleteProduct);

// Offers
router.get('/offers', adminController.listOffers);
router.get('/offers/:id', adminController.getOffer);
router.post('/offers', validate(createOfferSchema), adminController.createOffer);
router.patch('/offers/:id', validate(updateOfferSchema), adminController.updateOffer);
router.delete('/offers/:id', adminController.deleteOffer);

// Payments & Settings
router.get('/payments', adminController.listPayments);
router.get('/orders', adminController.listOrders);
router.patch(
  '/orders/delivery-date/bulk',
  validate(bulkUpdateOrderDeliveryDateSchema),
  adminController.bulkUpdateOrderDeliveryDate
);
router.get('/orders/:id', adminController.getOrderDetails);
router.patch(
  '/orders/:id/delivery-date',
  validate(updateOrderDeliveryDateSchema),
  adminController.updateOrderDeliveryDate
);
router.get('/subscriptions', adminController.listSubscriptions);
router.get('/subscriptions/:id', adminController.getSubscriptionDetails);
router.get('/complaints', adminController.listComplaints);
router.get('/complaints/:id', adminController.getComplaintDetails);
router.post('/complaints/:id/resolve', validate(resolveComplaintSchema), adminController.resolveComplaint);
router.get('/bottle-returns', adminController.listBottleReturns);
router.get('/settings', adminController.getSettings);
router.put('/settings', validate(putSettingsSchema), adminController.putSettings);
router.patch('/settings', validate(putSettingsSchema), adminController.putSettings);
router.patch('/settings', validate(putSettingsSchema), adminController.putSettings);

export default router;
