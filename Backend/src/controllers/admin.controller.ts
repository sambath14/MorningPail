import crypto from 'crypto';
import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { AppError } from '../utils/errorResponse';
import { query } from '../config/db';
import * as adminService from '../services/admin.service';
import * as walletService from '../services/wallet.service';
import * as productService from '../services/product.service';
import * as settingsService from '../services/settings.service';

export const getDashboard = asyncHandler(async (_req: Request, res: Response) => {
  const stats = await adminService.getDashboardStats();
  sendSuccess(res, stats, 'Dashboard fetched');
});

export const getTomorrowDemand = asyncHandler(async (_req: Request, res: Response) => {
  const demand = await adminService.getTomorrowDemand();
  sendSuccess(res, demand, 'Tomorrow demand fetched');
});

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = req.query.search as string | undefined;
  const result = await adminService.listCustomers(page, limit, search);
  sendSuccess(res, result.items, 'Customers fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const getCustomerDetails = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.getCustomerDetails(req.params.id as string);
  sendSuccess(res, data, 'Customer details fetched');
});

export const adjustCustomerWallet = asyncHandler(async (req: Request, res: Response) => {
  const customerId = req.params.id as string;
  const custRes = await query(`SELECT id FROM users WHERE id = $1 AND role = 'customer'`, [customerId]);
  if (custRes.rows.length === 0) {
    throw new AppError('Customer not found', 404);
  }
  const { type, amount, amountPaise, reason, idempotencyKey } = req.body;
  const finalAmount = amount ?? amountPaise;
  const result = await walletService.applyWalletEntry({
    customerId,
    type,
    amount: finalAmount,
    source: type === 'credit' ? 'admin_credit' : 'admin_debit',
    reason,
    idempotencyKey: idempotencyKey ?? `admin_${crypto.randomUUID()}`,
    checkAvailableForDebit: type === 'debit',
  });
  sendSuccess(res, result, result.applied ? 'Wallet adjusted' : 'Duplicate request ignored');
});

export const updateCustomerLocation = asyncHandler(async (req: Request, res: Response) => {
  const { address, lat, lng } = req.body;
  const updated = await adminService.updateCustomerLocation(
    req.params.id as string,
    address,
    lat,
    lng
  );
  sendSuccess(res, updated, 'Customer location updated');
});

export const assignRider = asyncHandler(async (req: Request, res: Response) => {
  const { riderId, lockAssignment } = req.body;
  const updated = await adminService.assignRiderToCustomer(
    req.params.id as string,
    riderId,
    lockAssignment
  );
  sendSuccess(res, updated, 'Rider assignment updated');
});

export const listRiders = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = req.query.search as string | undefined;
  const result = await adminService.listRiders(page, limit, search);
  sendSuccess(res, result.items, 'Riders fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const getRiderDetails = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.getRiderDetails(req.params.id as string);
  sendSuccess(res, data, 'Rider details fetched');
});

export const addRider = asyncHandler(async (req: Request, res: Response) => {
  const rider = await adminService.addRider(req.body);
  sendSuccess(res, rider, 'Rider created', 201);
});

export const updateRouteOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await adminService.updateRiderRouteOrder(
    req.params.id as string,
    req.body.customerIds
  );
  sendSuccess(res, result, 'Route order updated');
});

export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = (req.query.search as string | undefined)?.toLowerCase();
  const all = await productService.listProducts({ activeOnly: false });
  const filtered = search
    ? all.filter((p) => p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search))
    : all;
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);
  sendSuccess(res, items, 'Products fetched', 200, {
    page,
    limit,
    total: filtered.length,
  });
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.getProductById(req.params.id as string);
  sendSuccess(res, product, 'Product fetched');
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.createProduct(req.body);
  sendSuccess(res, product, 'Product created', 201);
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.updateProduct(req.params.id as string, req.body);
  sendSuccess(res, product, 'Product updated');
});

export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.updateProduct(req.params.id as string, { active: false });
  sendSuccess(res, product, 'Product deactivated');
});

export const listOffers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = (req.query.search as string | undefined)?.toLowerCase();
  const all = await adminService.listOffersAdmin();
  const filtered = search
    ? all.filter((o) => o.title.toLowerCase().includes(search) || o.code.toLowerCase().includes(search))
    : all;
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);
  sendSuccess(res, items, 'Offers fetched', 200, {
    page,
    limit,
    total: filtered.length,
  });
});

export const getOffer = asyncHandler(async (req: Request, res: Response) => {
  const offer = await adminService.getOfferAdmin(req.params.id as string);
  sendSuccess(res, offer, 'Offer fetched');
});

export const createOffer = asyncHandler(async (req: Request, res: Response) => {
  const offer = await adminService.createOffer(req.body);
  sendSuccess(res, offer, 'Offer created', 201);
});

export const updateOffer = asyncHandler(async (req: Request, res: Response) => {
  const offer = await adminService.updateOffer(req.params.id as string, req.body);
  sendSuccess(res, offer, 'Offer updated');
});

export const deleteOffer = asyncHandler(async (req: Request, res: Response) => {
  const offer = await adminService.updateOffer(req.params.id as string, { active: false });
  sendSuccess(res, offer, 'Offer deactivated');
});

export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = req.query.search as string | undefined;
  const status = req.query.status as string | undefined;
  const result = await adminService.listPayments(page, limit, search, status);
  sendSuccess(res, result.items, 'Payments fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const getSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await settingsService.getSettings();
  sendSuccess(res, settings, 'Settings fetched');
});

export const putSettings = asyncHandler(async (req: Request, res: Response) => {
  const updated = await settingsService.updateSettings({
    order_cutoff_ist:
      req.body.orderCutoffTimeIst ?? req.body.order_cutoff_ist ?? req.body.order_cutoff ?? req.body.orderCutoff,
    rider_lockout_ist:
      req.body.riderLockoutTimeIst ?? req.body.rider_lockout_ist ?? req.body.rider_lockout ?? req.body.riderLockout,
    rider_start_time_ist:
      req.body.riderStartTimeIst ?? req.body.rider_start_time_ist,
  });
  sendSuccess(res, updated, 'Settings updated');
});

export const getCustomerLedger = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const result = await adminService.getCustomerLedgerAdmin(req.params.id as string, page, limit);
  sendSuccess(res, result.items, 'Customer ledger fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const getCustomerPayments = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const result = await adminService.getCustomerPaymentsAdmin(req.params.id as string, page, limit);
  sendSuccess(res, result.items, 'Customer payments fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const listSubscriptions = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = req.query.search as string | undefined;
  const status = req.query.status as string | undefined;
  const frequency = req.query.frequency as string | undefined;
  const result = await adminService.listSubscriptionsAdmin(page, limit, search, status, frequency);
  res.status(200).json({
    success: true,
    message: 'Subscriptions fetched',
    data: result.items,
    subscriptions: result.items,
    summary: result.summary,
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const getSubscriptionDetails = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.getSubscriptionByIdAdmin(req.params.id as string);
  sendSuccess(res, data, 'Subscription details fetched');
});

export const listComplaints = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const role = req.query.role as string | undefined;
  const status = req.query.status as string | undefined;
  const result = await adminService.listComplaints(role, status, page, limit);
  sendSuccess(res, result.items, 'Complaints fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const getComplaintDetails = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.getComplaintById(req.params.id as string);
  sendSuccess(res, data, 'Complaint details fetched');
});

export const resolveComplaint = asyncHandler(async (req: Request, res: Response) => {
  const { message, refundAmountPaise } = req.body;
  const data = await adminService.resolveComplaint(
    req.params.id as string,
    req.user!.id,
    message,
    refundAmountPaise
  );
  sendSuccess(res, data, 'Complaint resolved');
});

export const listBottleReturns = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const status = req.query.status as string | undefined;
  const result = await adminService.listBottleReturnsAdmin(page, limit, status);
  sendSuccess(res, result.items, 'Bottle returns fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const date = req.query.date as string | undefined;
  const status = (req.query.status as string | undefined) ?? 'all';
  const search = req.query.search as string | undefined;
  const result = await adminService.listAdminOrders(date, status, search);
  res.status(200).json({
    success: true,
    message: 'Orders fetched',
    data: result,
    date: result.date,
    summary: result.summary,
    productSummary: result.productSummary,
    orders: result.orders,
  });
});

export const getOrderDetails = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.getAdminOrderById(req.params.id as string);
  sendSuccess(res, data, 'Order details fetched');
});

export const updateOrderDeliveryDate = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.updateAdminOrderDeliveryDate(
    req.params.id as string,
    req.body.deliveryDate
  );
  sendSuccess(res, data, 'Delivery date updated for testing');
});

export const bulkUpdateOrderDeliveryDate = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.bulkUpdateAdminOrderDeliveryDate(
    req.body.orderIds,
    req.body.deliveryDate
  );
  sendSuccess(res, data, 'Delivery date updated for testing');
});
