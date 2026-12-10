import http from 'http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const fcmMocks = vi.hoisted(() => ({
  cert: vi.fn((account) => account),
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(),
  getMessaging: vi.fn(),
  sendEachForMulticast: vi.fn(),
}));

vi.mock('firebase-admin/app', () => ({
  cert: fcmMocks.cert,
  getApps: fcmMocks.getApps,
  initializeApp: fcmMocks.initializeApp,
}));
vi.mock('firebase-admin/messaging', () => ({
  getMessaging: fcmMocks.getMessaging,
}));

import app from '../app';
import { pool } from '../config/db';
import { env } from '../config/env';
import { sendCustomerPush } from '../services/fcm.service';

let server: http.Server;
let baseUrl: string;
let adminToken = '';
let customerToken = '';
let customerId = '';
let riderToken = '';
let productId = '';
const createdProductIds: string[] = [];
const createdCustomerPhones: string[] = [];

beforeAll(async () => {
  fcmMocks.getMessaging.mockReturnValue({
    sendEachForMulticast: fcmMocks.sendEachForMulticast,
  });
  fcmMocks.sendEachForMulticast.mockImplementation(async ({ tokens }: { tokens: string[] }) => ({
    successCount: tokens.length,
    failureCount: 0,
    responses: tokens.map(() => ({ success: true, messageId: 'mock-message-id' })),
  }));

  await new Promise<void>((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  // Clean up synthetic test data
  for (const pid of createdProductIds) {
    await pool.query(`DELETE FROM products WHERE id = $1`, [pid]).catch(() => {});
  }
  for (const phone of createdCustomerPhones) {
    await pool.query(`DELETE FROM users WHERE phone = $1 AND role = 'customer'`, [phone]).catch(() => {});
  }

  server.closeAllConnections?.();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await pool.end();
});

async function request(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, headers: res.headers, body };
}

describe('Backend API Integration', { timeout: 20000 }, () => {
  describe('Health & 404', () => {
    it('GET /health returns 200 ok', async () => {
      const { status, body } = await request('/health');
      expect(status).toBe(200);
      expect(body?.success).toBe(true);
    });

    it('returns 404 JSON for unknown routes', async () => {
      const { status, body } = await request('/api/does-not-exist');
      expect(status).toBe(404);
      expect(body?.success).toBe(false);
    });
  });

  describe('Auth & Role Boundaries', () => {
    it('POST /api/admin/auth/login rejects invalid credentials with 401', async () => {
      const { status, body } = await request('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'wrong@example.com', password: 'wrong' }),
      });
      expect(status).toBe(401);
      expect(body?.success).toBe(false);
    });

    it('POST /api/admin/auth/login succeeds with seeded admin', async () => {
      const { status, body } = await request('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: env.adminEmail, password: env.adminPassword }),
      });
      expect(status).toBe(200);
      expect(body?.data?.token).toBeTruthy();
      adminToken = body.data.token;
    });

    it('POST /api/auth/login rejects empty payload with 400 and bad OTP with 401', async () => {
      const bad = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      expect(bad.status).toBe(400);

      const badOtp = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '9900000001', otp: '000000', role: 'customer' }),
      });
      expect(badOtp.status).toBe(401);
    });

    it('POST /api/auth/login logs in seeded customer and rider, rejects unknown rider with 404', async () => {
      const cust = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '9900000001', otp: env.mockOtp, role: 'customer' }),
      });
      expect(cust.status).toBe(200);
      customerToken = cust.body.data.token;
      customerId = cust.body.data.user.id;

      const rider = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '9800000001', otp: env.mockOtp, role: 'rider' }),
      });
      expect(rider.status).toBe(200);
      riderToken = rider.body.data.token;

      const unknownRider = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '9000000099', otp: env.mockOtp, role: 'rider' }),
      });
      expect(unknownRider.status).toBe(404);
    });

    it('registers FCM tokens on customer login and removes them on logout', async () => {
      const phone = `92${String(Date.now()).slice(-8)}`;
      const firstFcmToken = `api-test-token-one-${phone}`;
      const secondFcmToken = `api-test-token-two-${phone}`;
      const previousFirebaseServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
      process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
        project_id: 'api-test-project',
        client_email: 'firebase@api-test-project.iam.gserviceaccount.com',
        private_key: 'test-private-key',
      });
      createdCustomerPhones.push(phone);

      const firstLogin = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          otp: env.mockOtp,
          role: 'customer',
          fcmToken: firstFcmToken,
        }),
      });
      expect(firstLogin.status).toBe(200);
      const customerId = firstLogin.body.data.user.id;

      const secondLogin = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          otp: env.mockOtp,
          role: 'customer',
          fcmToken: secondFcmToken,
        }),
      });
      expect(secondLogin.status).toBe(200);
      const authHeaders = { Authorization: `Bearer ${secondLogin.body.data.token}` };

      const registered = await pool.query(
        `SELECT token, customer_id, active, updated_at FROM customer_fcm_tokens
         WHERE customer_id = $1 AND active = true ORDER BY token`,
        [customerId]
      );
      expect(registered.rows.map((row) => row.token)).toEqual([firstFcmToken, secondFcmToken]);
      expect(registered.rows.every((row) => row.customer_id === customerId && row.active)).toBe(true);
      expect(registered.rows.every((row) => row.updated_at instanceof Date)).toBe(true);
      expect(fcmMocks.sendEachForMulticast).toHaveBeenCalledWith(
        expect.objectContaining({
          tokens: [firstFcmToken],
          notification: expect.objectContaining({ title: 'Welcome back to MorningPail' }),
          data: { type: 'LOGIN' },
        })
      );

      const removeOne = await request('/api/auth/logout', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ fcmToken: firstFcmToken }),
      });
      expect(removeOne.status).toBe(200);
      const remaining = await pool.query(
        `SELECT token FROM customer_fcm_tokens WHERE customer_id = $1 AND active = true`,
        [customerId]
      );
      expect(remaining.rows.map((row) => row.token)).toEqual([secondFcmToken]);

      const removeAll = await request('/api/auth/logout', {
        method: 'POST',
        headers: authHeaders,
      });
      expect(removeAll.status).toBe(200);
      const afterLogout = await pool.query(
        `SELECT token FROM customer_fcm_tokens WHERE customer_id = $1 AND active = true`,
        [customerId]
      );
      expect(afterLogout.rows).toHaveLength(0);

      const callCountAfterLoginPush = fcmMocks.sendEachForMulticast.mock.calls.length;
      await sendCustomerPush(
        customerId,
        { title: 'Post logout test', body: 'This must not be sent' },
        { type: 'TEST' }
      );
      expect(fcmMocks.sendEachForMulticast).toHaveBeenCalledTimes(callCountAfterLoginPush);
      if (previousFirebaseServiceAccount === undefined) {
        delete process.env.FIREBASE_SERVICE_ACCOUNT;
      } else {
        process.env.FIREBASE_SERVICE_ACCOUNT = previousFirebaseServiceAccount;
      }
    });

    it('enforces 401 unauthenticated and 403 cross-role access', async () => {
      expect((await request('/api/admin/dashboard')).status).toBe(401);
      expect((await request('/api/auth/me')).status).toBe(401);

      const custOnAdmin = await request('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      expect(custOnAdmin.status).toBe(403);

      const custOnRider = await request('/api/rider/route', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      expect(custOnRider.status).toBe(403);

      const me = await request('/api/auth/me', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      expect(me.status).toBe(200);
      expect(me.body.data.id).toBe(customerId);
    });
  });

  describe('Admin Endpoints & Edge Cases', () => {
    it('GET /api/admin/dashboard and /demand/tomorrow return 200', async () => {
      const dash = await request('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(dash.status).toBe(200);
      expect(typeof dash.body.data.totalCustomers).toBe('number');
      expect(typeof dash.body.data.totalRiders).toBe('number');

      const demand = await request('/api/admin/demand/tomorrow', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(demand.status).toBe(200);
      expect(Array.isArray(demand.body.data.summary)).toBe(true);
    });

    it('GET/PUT/PATCH /api/admin/settings and GET /api/settings work', async () => {
      const pub = await request('/api/settings');
      expect(pub.status).toBe(200);

      const getRes = await request('/api/admin/settings', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(getRes.status).toBe(200);

      const patchRes = await request('/api/admin/settings', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ order_cutoff_ist: getRes.body.data.orderCutoff }),
      });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.orderCutoff).toBe(getRes.body.data.orderCutoff);
    });

    it('handles invalid UUIDs (400) and missing customer (404) cleanly on customer & wallet endpoints', async () => {
      const badUuid = await request('/api/admin/customers/not-a-uuid', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(badUuid.status).toBe(400);

      const missingCust = await request('/api/admin/customers/00000000-0000-0000-0000-000000000000', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(missingCust.status).toBe(404);

      const badWalletUuid = await request('/api/admin/customers/not-a-uuid/wallet', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ type: 'credit', amount: 1000, reason: 'Test' }),
      });
      expect(badWalletUuid.status).toBe(400);

      const missingWalletCust = await request(
        '/api/admin/customers/00000000-0000-0000-0000-000000000000/wallet',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ type: 'credit', amount: 1000, reason: 'Test' }),
        }
      );
      expect(missingWalletCust.status).toBe(404);

      const badAmount = await request(`/api/admin/customers/${customerId}/wallet`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ type: 'credit', amount: -500, reason: 'Invalid' }),
      });
      expect(badAmount.status).toBe(400);
    });

    it('credits and debits customer wallet idempotently and rejects overdraft', async () => {
      const key = `test-credit-${Date.now()}`;
      const credit1 = await request(`/api/admin/customers/${customerId}/wallet`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ type: 'credit', amount: 1000, reason: 'API test credit', idempotencyKey: key }),
      });
      expect(credit1.status).toBe(200);
      expect(credit1.body.data.applied).toBe(true);
      const afterCredit = credit1.body.data.balance;

      // Duplicate key must not double-credit
      const credit2 = await request(`/api/admin/customers/${customerId}/wallet`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ type: 'credit', amount: 1000, reason: 'API test credit', idempotencyKey: key }),
      });
      expect(credit2.status).toBe(200);
      expect(credit2.body.data.applied).toBe(false);
      expect(credit2.body.data.balance).toBe(afterCredit);

      // Revert with debit
      const debit = await request(`/api/admin/customers/${customerId}/wallet`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ type: 'debit', amount: 1000, reason: 'API test revert' }),
      });
      expect(debit.status).toBe(200);
      expect(debit.body.data.balance).toBe(afterCredit - 1000);

      // Overdraft rejected cleanly with 400
      const overdraft = await request(`/api/admin/customers/${customerId}/wallet`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ type: 'debit', amount: 999999999, reason: 'Overdraft test' }),
      });
      expect(overdraft.status).toBe(400);
    });

    it('lists riders, payments, offers, and supports Products CRUD + validation', async () => {
      const riders = await request('/api/admin/riders', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(riders.status).toBe(200);
      expect(riders.body.data.length).toBeGreaterThanOrEqual(2);

      const payments = await request('/api/admin/payments?page=1&limit=10', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(payments.status).toBe(200);

      const offers = await request('/api/admin/offers', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(offers.status).toBe(200);
      expect(offers.body.data[0]).toHaveProperty('usedCount');
      expect(offers.body.data[0]).toHaveProperty('totalDiscountPaise');

      const invalidProd = await request('/api/admin/products', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: 'Invalid Product',
          unit: '1L',
          pricePaise: 5000,
          category: 'Milk',
          allowOneTime: false,
          allowSubscription: false,
        }),
      });
      expect(invalidProd.status).toBe(400);

      const createdProd = await request('/api/admin/products', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: `Test Milk ${Date.now()}`,
          unit: '500ml',
          pricePaise: 3500,
          category: 'Milk',
          allowOneTime: true,
          allowSubscription: true,
          subscriptionFrequencies: ['daily'],
          subscriptionPlanDays: [7],
        }),
      });
      expect(createdProd.status).toBe(201);
      createdProductIds.push(createdProd.body.data.id);

      const getProd = await request(`/api/admin/products/${createdProd.body.data.id}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(getProd.status).toBe(200);
    });
  });

  describe('Customer, Cart Preview, Checkout 409/422, Rider & Jobs', () => {
    it('GET /api/products returns seeded products and /api/offers returns home offers', async () => {
      const prods = await request('/api/products');
      expect(prods.status).toBe(200);
      expect(Array.isArray(prods.body.data)).toBe(true);
      expect(prods.body.data.length).toBeGreaterThanOrEqual(6);
      productId = prods.body.data[0].id;

      const offers = await request('/api/offers');
      expect(offers.status).toBe(200);
      expect(offers.body.data[0]).toHaveProperty('displayText');
    });

    it('serves empty customer profile and notification states, validates address updates, and marks notifications read', async () => {
      const phone = `93${String(Date.now()).slice(-8)}`;
      createdCustomerPhones.push(phone);
      const login = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone, otp: env.mockOtp, role: 'customer' }),
      });
      expect(login.status).toBe(200);
      const customerId = login.body.data.user.id;
      const headers = { Authorization: `Bearer ${login.body.data.token}` };

      await pool.query(`DELETE FROM notifications WHERE user_id = $1`, [customerId]);

      const profile = await request('/api/customer/profile', { headers });
      expect(profile.status).toBe(200);
      expect(profile.body.data).toMatchObject({
        id: customerId,
        role: 'customer',
        phone,
        email: null,
        address: null,
        lat: null,
        lng: null,
        deliveryInstructions: null,
        locationConfirmed: false,
      });
      for (const field of [
        'name',
        'phone',
        'email',
        'address',
        'lat',
        'lng',
        'deliveryInstructions',
        'locationConfirmed',
      ]) {
        expect(profile.body.data).toHaveProperty(field);
      }

      const emptyNotifications = await request('/api/customer/notifications', { headers });
      expect(emptyNotifications.status).toBe(200);
      expect(emptyNotifications.body.data).toEqual([]);
      expect(emptyNotifications.body.notifications).toEqual([]);
      expect(emptyNotifications.body.unreadCount).toBe(0);

      const invalidAddress = await request('/api/customer/location', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ address: '  ', lat: 95, lng: 200 }),
      });
      expect(invalidAddress.status).toBe(400);
      expect(invalidAddress.body.code).toBe('VALIDATION_ERROR');

      const savedAddress = await request('/api/customer/location', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          address: '  100 Test Street, Bengaluru  ',
          lat: 12.9716,
          lng: 77.5946,
        }),
      });
      expect(savedAddress.status).toBe(200);
      expect(savedAddress.body.data).toMatchObject({
        id: customerId,
        role: 'customer',
        address: '100 Test Street, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
        deliveryInstructions: null,
        locationConfirmed: true,
      });
      expect(savedAddress.body.data).toHaveProperty('phone', phone);
      expect(savedAddress.body.data).toHaveProperty('email', null);

      const invalidProfileUpdate = await request('/api/customer/profile', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ address: '  ' }),
      });
      expect(invalidProfileUpdate.status).toBe(400);
      expect(invalidProfileUpdate.body.code).toBe('VALIDATION_ERROR');

      const profileUpdate = await request('/api/customer/profile', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ deliveryInstructions: 'Leave at the door' }),
      });
      expect(profileUpdate.status).toBe(200);
      expect(profileUpdate.body.data.address).toBe('100 Test Street, Bengaluru');
      expect(profileUpdate.body.data.deliveryInstructions).toBe('Leave at the door');

      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO notifications (user_id, title, body, type)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [customerId, 'Test notice', 'Notification body', 'test']
      );
      const notificationId = inserted.rows[0].id;
      const notificationList = await request('/api/notifications?page=1&limit=10', { headers });
      expect(notificationList.status).toBe(200);
      expect(notificationList.body.unreadCount).toBe(1);
      expect(notificationList.body.notifications).toHaveLength(1);
      expect(notificationList.body.notifications[0]).toMatchObject({
        id: notificationId,
        title: 'Test notice',
        body: 'Notification body',
        type: 'test',
        isRead: false,
        readAt: null,
        data: null,
      });
      expect(notificationList.body.notifications[0].createdAt).toEqual(expect.any(String));

      const invalidNotificationId = await request('/api/customer/notifications/read', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: 'not-a-uuid' }),
      });
      expect(invalidNotificationId.status).toBe(400);
      expect(invalidNotificationId.body.code).toBe('VALIDATION_ERROR');

      const missingNotification = await request('/api/customer/notifications/read', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: '00000000-0000-0000-0000-000000000000' }),
      });
      expect(missingNotification.status).toBe(404);

      const markRead = await request('/api/customer/notifications/read', {
        method: 'POST',
        headers,
        body: JSON.stringify({ id: notificationId }),
      });
      expect(markRead.status).toBe(200);
      expect(markRead.body.data.updatedCount).toBe(1);

      const secondNotification = await pool.query<{ id: string }>(
        `INSERT INTO notifications (user_id, title, body, type)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [customerId, 'Second notice', 'Second notification body', 'test']
      );
      const markAll = await request('/api/notifications/read', {
        method: 'POST',
        headers,
        body: JSON.stringify({ all: true }),
      });
      expect(markAll.status).toBe(200);
      expect(markAll.body.data.updatedCount).toBe(1);

      const finalNotifications = await request('/api/customer/notifications', { headers });
      expect(finalNotifications.body.unreadCount).toBe(0);
      expect(finalNotifications.body.notifications).toHaveLength(2);
      expect(
        finalNotifications.body.notifications.find(
          (item: { id: string }) => item.id === secondNotification.rows[0].id
        ).isRead
      ).toBe(true);

      const invalidReadRequest = await request('/api/customer/notifications/read', {
        method: 'POST',
        headers,
        body: JSON.stringify({ all: false }),
      });
      expect(invalidReadRequest.status).toBe(400);
    });

    it('fetches customer wallet, ledger, subscriptions, orders, and streak', async () => {
      const headers = { Authorization: `Bearer ${customerToken}` };
      expect((await request('/api/customer/wallet', { headers })).status).toBe(200);
      expect((await request('/api/customer/wallet/ledger', { headers })).status).toBe(200);
      expect((await request('/api/customer/subscriptions', { headers })).status).toBe(200);
      expect((await request('/api/customer/orders', { headers })).status).toBe(200);
      expect((await request('/api/streak', { headers })).status).toBe(200);
    });

    it('POST /api/cart/preview computes totals and /checkout/create-order enforces 409 and 422', async () => {
      const preview = await request('/api/cart/preview', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: JSON.stringify({
          lines: [{ type: 'one_time', productId, qty: 2 }],
        }),
      });
      expect(preview.status).toBe(200);
      expect(preview.body.data.payablePaise).toBeGreaterThan(0);

      const priceChanged = await request('/api/checkout/create-order', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
        body: JSON.stringify({
          lines: [{ type: 'one_time', productId, qty: 2 }],
          expectedPayablePaise: 100,
        }),
      });
      expect(priceChanged.status).toBe(409);
      expect(priceChanged.body.code).toBe('PRICE_CHANGED');

      // Synthetic customer with no location -> 422 LOCATION_REQUIRED
      const tempPhone = `91${String(Date.now()).slice(-8)}`;
      createdCustomerPhones.push(tempPhone);
      const tempLogin = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: tempPhone, otp: env.mockOtp, role: 'customer' }),
      });
      expect(tempLogin.status).toBe(200);

      const noLoc = await request('/api/checkout/create-order', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tempLogin.body.data.token}` },
        body: JSON.stringify({
          lines: [{ type: 'recharge', amountPaise: 10000 }],
        }),
      });
      expect(noLoc.status).toBe(422);
      expect(noLoc.body.code).toBe('LOCATION_REQUIRED');
    });

    it('GET /api/rider/route returns stops and /api/internal/jobs/tick rejects missing secret', async () => {
      const route = await request('/api/rider/route', {
        headers: { Authorization: `Bearer ${riderToken}` },
      });
      expect(route.status).toBe(200);
      expect(Array.isArray(route.body.data.stops)).toBe(true);
      expect(Array.isArray(route.body.data.loadSummary)).toBe(true);

      const tick = await request('/api/internal/jobs/tick', { method: 'POST' });
      expect(tick.status).toBe(401);
    }, 40000);
  });

  describe('CORS configuration', () => {
    it('allows production CRM origin with credentials', async () => {
      const { status, headers } = await request('/health', {
        headers: { Origin: 'https://morningpail-crm.onrender.com' },
      });
      expect(status).toBe(200);
      expect(headers.get('access-control-allow-origin')).toBe('https://morningpail-crm.onrender.com');
      expect(headers.get('access-control-allow-credentials')).toBe('true');
    });

    it('allows local development origins (localhost and 127.0.0.1)', async () => {
      for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
        const { status, headers } = await request('/health', {
          headers: { Origin: origin },
        });
        expect(status).toBe(200);
        expect(headers.get('access-control-allow-origin')).toBe(origin);
      }
    });

    it('rejects unauthorized origins with 403', async () => {
      const { status, headers } = await request('/health', {
        headers: { Origin: 'https://evil.example.com' },
      });
      expect(status).toBe(403);
      expect(headers.get('access-control-allow-origin')).toBeNull();
    });

    it('handles OPTIONS preflight and allows Authorization & Content-Type headers', async () => {
      const { status, headers } = await request('/api/admin/dashboard', {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://morningpail-crm.onrender.com',
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Content-Type, Authorization',
        },
      });
      expect(status).toBe(204);
      expect(headers.get('access-control-allow-origin')).toBe('https://morningpail-crm.onrender.com');
      expect(headers.get('access-control-allow-headers')).toContain('Authorization');
      expect(headers.get('access-control-allow-methods')).toContain('PATCH');
    });

    it('includes CORS headers on API error responses (e.g. 401)', async () => {
      const { status, headers } = await request('/api/admin/dashboard', {
        headers: {
          Origin: 'https://morningpail-crm.onrender.com',
          Authorization: 'Bearer invalid-token',
        },
      });
      expect(status).toBe(401);
      expect(headers.get('access-control-allow-origin')).toBe('https://morningpail-crm.onrender.com');
      expect(headers.get('access-control-allow-credentials')).toBe('true');
    });
  });
});

describe('Wallet Concurrency & Invariants', () => {
  it('10 concurrent debits of Rs 5 on Rs 20 balance -> exactly 4 succeed, balance never < 0', async () => {
    const { query } = await import('../config/db');
    const { applyWalletEntry } = await import('../services/wallet.service');
    const phone = `9999${Date.now().toString().slice(-6)}`;
    const userRes = await query<{ id: string }>(
      `INSERT INTO users (role, name, phone) VALUES ('customer', 'Concurrency Test', $1) RETURNING id`,
      [phone]
    );
    const customerId = userRes.rows[0].id;

    try {
      await applyWalletEntry({
        customerId,
        type: 'credit',
        amount: 2000,
        source: 'test',
        reason: 'Initial Rs 20',
        idempotencyKey: `conc-init-${customerId}`,
      });

      const results = await Promise.allSettled(
        Array.from({ length: 10 }, (_, idx) =>
          applyWalletEntry({
            customerId,
            type: 'debit',
            amount: 500,
            source: 'test',
            reason: `Concurrent debit ${idx}`,
            idempotencyKey: `conc-deb-${customerId}-${idx}`,
            checkAvailableForDebit: true,
          })
        )
      );

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');
      expect(fulfilled.length).toBe(4);
      expect(rejected.length).toBe(6);

      const wRes = await query<{ balance: number }>(`SELECT balance FROM wallets WHERE customer_id = $1`, [customerId]);
      expect(wRes.rows[0].balance).toBe(0);
    } finally {
      await query(`DELETE FROM wallet_ledger WHERE customer_id = $1`, [customerId]);
      await query(`DELETE FROM wallets WHERE customer_id = $1`, [customerId]);
      await query(`DELETE FROM users WHERE id = $1`, [customerId]);
    }
  }, 20000);
});

describe('Admin Orders & Subscriptions Modules', () => {
  it('GET /api/admin/orders and /api/admin/subscriptions return structured summaries and handle 400/404', async () => {
    const base = 'http://127.0.0.1';
    const http = await import('http');
    const app = (await import('../app')).default;
    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    const addr = srv.address() as { port: number };
    const url = `${base}:${addr.port}`;

    try {
      const loginRes = await fetch(`${url}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@morningpail.in', password: 'Admin@123' }),
      }).then((r) => r.json());
      const token = loginRes?.data?.token;
      expect(typeof token).toBe('string');
      const headers = { Authorization: `Bearer ${token}` };

      const ordersRes = await fetch(`${url}/api/admin/orders?status=all`, { headers });
      expect(ordersRes.status).toBe(200);
      const ordersJson = await ordersRes.json();
      expect(ordersJson.success).toBe(true);
      expect(ordersJson.summary).toBeDefined();
      expect(Array.isArray(ordersJson.productSummary)).toBe(true);
      expect(Array.isArray(ordersJson.orders)).toBe(true);

      const badIdRes = await fetch(`${url}/api/admin/orders/not-a-uuid`, { headers });
      expect(badIdRes.status).toBe(400);

      const missingIdRes = await fetch(
        `${url}/api/admin/orders/00000000-0000-0000-0000-000000000000`,
        { headers }
      );
      expect(missingIdRes.status).toBe(404);

      const subsRes = await fetch(`${url}/api/admin/subscriptions?status=active`, { headers });
      expect(subsRes.status).toBe(200);
      const subsJson = await subsRes.json();
      expect(subsJson.success).toBe(true);
      expect(subsJson.summary).toBeDefined();
      expect(Array.isArray(subsJson.subscriptions)).toBe(true);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  }, 20000);
});

describe('Rider Redesign Endpoints', () => {
  it('GET /api/rider/route, /api/rider/progress, and GET/PATCH /api/rider/profile return expected shapes', async () => {
    const http = await import('http');
    const app = (await import('../app')).default;
    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    const addr = srv.address() as { port: number };
    const url = `http://127.0.0.1:${addr.port}`;

    try {
      const loginJson = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9800000001', otp: '123456', role: 'rider' }),
      }).then((r) => r.json());
      const token = loginJson?.data?.token;
      expect(typeof token).toBe('string');
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

      const routeRes = await fetch(`${url}/api/rider/route`, { headers });
      expect(routeRes.status).toBe(200);
      const routeJson = await routeRes.json();
      expect(routeJson.data.deliveryWindow).toBeDefined();
      expect(routeJson.data.overallSummary).toBeDefined();
      expect(Array.isArray(routeJson.data.loadSummary)).toBe(true);

      const progRes = await fetch(`${url}/api/rider/progress`, { headers });
      expect(progRes.status).toBe(200);
      const progJson = await progRes.json();
      expect(Array.isArray(progJson.data.milestones)).toBe(true);
      expect(progJson.data.streak).toBeDefined();
      expect(progJson.data.streaks).toBeDefined();
      expect(Array.isArray(progJson.data.leaderboard)).toBe(true);

      const profRes = await fetch(`${url}/api/rider/profile`, { headers });
      expect(profRes.status).toBe(200);
      const profJson = await profRes.json();
      expect(profJson.data.role).toBe('rider');

      const patchRes = await fetch(`${url}/api/rider/profile`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ vehicleNumber: 'KA-01-MP-0001' }),
      });
      expect(patchRes.status).toBe(200);
      const patchJson = await patchRes.json();
      expect(patchJson.data.vehicleNumber).toBe('KA-01-MP-0001');
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  }, 20000);
});

describe('Bottle Returns, Rider Pickups & Admin Dashboard Counts', () => {
  it('supports customer bottle return -> rider pickup confirm -> admin dashboard counts', async () => {
    const http = await import('http');
    const app = (await import('../app')).default;
    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    const addr = srv.address() as { port: number };
    const url = `http://127.0.0.1:${addr.port}`;

    let createdId: string | null = null;
    try {
      const custLogin = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9900000001', otp: '123456', role: 'customer' }),
      }).then((r) => r.json());
      const custHeaders = {
        Authorization: `Bearer ${custLogin.data.token}`,
        'Content-Type': 'application/json',
      };

      const invalidZeroRes = await fetch(`${url}/api/customer/bottle-returns`, {
        method: 'POST',
        headers: custHeaders,
        body: JSON.stringify({ bottleCount: 0 }),
      });
      expect(invalidZeroRes.status).toBe(400);

      const invalidBoolRes = await fetch(`${url}/api/customer/bottle-returns`, {
        method: 'POST',
        headers: custHeaders,
        body: JSON.stringify({ bottleCount: true }),
      });
      expect(invalidBoolRes.status).toBe(400);

      const createRes = await fetch(`${url}/api/customer/bottle-returns`, {
        method: 'POST',
        headers: custHeaders,
        body: JSON.stringify({ bottleCount: '2', notes: 'API test bottle return' }),
      });
      expect(createRes.status).toBe(201);
      const createJson = await createRes.json();
      createdId = createJson.data?.id ?? null;
      expect(typeof createdId).toBe('string');
      expect(createJson.data?.bottleCount).toBe(2);
      expect(createJson.data?.status).toBe('pending');

      const listRes = await fetch(`${url}/api/customer/bottle-returns`, { headers: custHeaders });
      expect(listRes.status).toBe(200);
      const listJson = await listRes.json();
      expect(Array.isArray(listJson.bottleReturns)).toBe(true);
      expect(typeof listJson.pendingCount).toBe('number');
      expect(typeof listJson.totalPendingBottles).toBe('number');

      const aliasRes = await fetch(`${url}/api/customer/collect-bottles`, { headers: custHeaders });
      expect(aliasRes.status).toBe(200);

      const riderLogin = await fetch(`${url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9800000001', otp: '123456', role: 'rider' }),
      }).then((r) => r.json());
      const riderHeaders = {
        Authorization: `Bearer ${riderLogin.data.token}`,
        'Content-Type': 'application/json',
      };

      const routeRes = await fetch(`${url}/api/rider/route`, { headers: riderHeaders });
      expect(routeRes.status).toBe(200);
      const routeJson = await routeRes.json();
      expect(Array.isArray(routeJson.data.pickups)).toBe(true);
      expect(typeof routeJson.data.overallSummary.pendingBottlePickups).toBe('number');
      expect(typeof routeJson.data.overallSummary.pickedUpBottlesToday).toBe('number');

      const confirmRes = await fetch(`${url}/api/rider/bottle-pickups/${createdId}/confirm`, {
        method: 'POST',
        headers: riderHeaders,
      });
      expect(confirmRes.status).toBe(200);
      const confirmJson = await confirmRes.json();
      expect(confirmJson.data.status).toBe('picked_up');

      const adminLogin = await fetch(`${url}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL || 'admin@morningpail.in',
          password: process.env.ADMIN_PASSWORD || 'Admin@123',
        }),
      }).then((r) => r.json());
      const adminHeaders = { Authorization: `Bearer ${adminLogin.data.token}` };

      const dashRes = await fetch(`${url}/api/admin/dashboard`, { headers: adminHeaders });
      expect(dashRes.status).toBe(200);
      const dashJson = await dashRes.json();
      expect(typeof dashJson.data.pickedUpBottleReturnsCount).toBe('number');
      expect(typeof dashJson.data.totalBottlesPickedUp).toBe('number');
      expect(typeof dashJson.data.totalBottlesPickedUpToday).toBe('number');
    } finally {
      if (createdId) {
        const { query } = await import('../config/db');
        await query('DELETE FROM bottle_returns WHERE id = $1', [createdId]).catch(() => {});
      }
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  }, 20000);
});

describe('Admin Change Delivery Date (Testing Purpose Only)', () => {
  it('PATCH /api/admin/orders/:id/delivery-date moves a future order to today, rejects 400/404', async () => {
    const http = await import('http');
    const app = (await import('../app')).default;
    const { query } = await import('../config/db');
    const { getISTDateString, addDaysIST } = await import('../utils/istTime');
    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', () => resolve()));
    const addr = srv.address() as { port: number };
    const url = `http://127.0.0.1:${addr.port}`;

    let testOrderId: string | null = null;
    try {
      const adminLogin = await fetch(`${url}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: process.env.ADMIN_EMAIL || 'admin@morningpail.in',
          password: process.env.ADMIN_PASSWORD || 'Admin@123',
        }),
      }).then((r) => r.json());
      const adminHeaders = {
        Authorization: `Bearer ${adminLogin.data.token}`,
        'Content-Type': 'application/json',
      };

      const custRes = await query<{ id: string }>(
        `SELECT id FROM users WHERE phone = '9900000001' LIMIT 1`
      );
      const prodRes = await query<{ id: string; name: string; unit: string; price: number }>(
        `SELECT id, name, unit, price FROM products LIMIT 1`
      );
      const customerId = custRes.rows[0].id;
      const prod = prodRes.rows[0];

      const today = getISTDateString();
      const tomorrow = addDaysIST(today, 1);

      const inserted = await query<{ id: string }>(
        `INSERT INTO one_time_orders (customer_id, delivery_date, items, total_amount, status)
         VALUES ($1, $2, $3::jsonb, $4, 'paid')
         RETURNING id`,
        [
          customerId,
          tomorrow,
          JSON.stringify([
            {
              productId: prod.id,
              name: prod.name,
              unit: prod.unit,
              quantity: 1,
              unitPricePaise: prod.price,
            },
          ]),
          prod.price,
        ]
      );
      testOrderId = inserted.rows[0].id;

      // 400 on invalid date
      const badDateRes = await fetch(`${url}/api/admin/orders/${testOrderId}/delivery-date`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ deliveryDate: '2026-02-30' }),
      });
      expect(badDateRes.status).toBe(400);

      // 400 on invalid UUID
      const badIdRes = await fetch(`${url}/api/admin/orders/not-a-uuid/delivery-date`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ deliveryDate: today }),
      });
      expect(badIdRes.status).toBe(400);

      // 404 on unknown UUID
      const notFoundRes = await fetch(
        `${url}/api/admin/orders/00000000-0000-0000-0000-000000000000/delivery-date`,
        {
          method: 'PATCH',
          headers: adminHeaders,
          body: JSON.stringify({ deliveryDate: today }),
        }
      );
      expect(notFoundRes.status).toBe(404);

      // 200 move tomorrow -> today
      const moveRes = await fetch(`${url}/api/admin/orders/${testOrderId}/delivery-date`, {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({ deliveryDate: today }),
      });
      expect(moveRes.status).toBe(200);
      const moveJson = await moveRes.json();
      expect(moveJson.data.updated).toBe(true);
      expect(moveJson.data.deliveryDate).toBe(today);

      // Confirm GET /api/admin/orders?date=<today> includes it
      const todayOrdersRes = await fetch(
        `${url}/api/admin/orders?date=${today}&status=all`,
        { headers: adminHeaders }
      );
      expect(todayOrdersRes.status).toBe(200);
      const todayOrdersJson = await todayOrdersRes.json();
      expect(todayOrdersJson.orders.some((o: { id: string }) => o.id === testOrderId)).toBe(true);
    } finally {
      if (testOrderId) {
        await query('DELETE FROM deliveries WHERE one_time_order_id = $1', [testOrderId]).catch(() => {});
        await query('DELETE FROM one_time_orders WHERE id = $1', [testOrderId]).catch(() => {});
      }
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  }, 20000);
});
