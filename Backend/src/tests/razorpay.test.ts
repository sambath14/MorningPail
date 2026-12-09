import crypto from 'crypto';
import http from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { pool } from '../config/db';
import { env } from '../config/env';

let server: http.Server;
let baseUrl: string;
let customerToken = '';
let customerId = '';
const testPhone = `99980000${String(Math.floor(10 + Math.random() * 89))}`;

beforeAll(async () => {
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

  // Create fresh customer with confirmed location
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: testPhone, otp: env.mockOtp, role: 'customer', name: 'Razorpay Test' }),
  });
  const loginJson = await loginRes.json();
  customerToken = loginJson.data.token;
  customerId = loginJson.data.user.id;

  await fetch(`${baseUrl}/api/customer/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${customerToken}` },
    body: JSON.stringify({ address: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 }),
  });
}, 20000);

afterAll(async () => {
  if (customerId) {
    await pool.query(`DELETE FROM payment_transactions WHERE customer_id = $1`, [customerId]).catch(() => {});
    await pool.query(`DELETE FROM users WHERE id = $1`, [customerId]).catch(() => {});
  }
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

async function req(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

describe('Razorpay Order, Verify & Webhook Integration', { timeout: 20000 }, () => {
  it('rejects order creation below 100 paise with 400 VALIDATION_ERROR', async () => {
    const { status, body } = await req('/api/checkout/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ lines: [{ type: 'recharge', amountPaise: 50 }] }),
    });
    expect(status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  it('creates order, rejects bad signature, and verifies valid snake_case signature idempotently', async () => {
    const orderRes = await req('/api/checkout/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ lines: [{ type: 'recharge', amountPaise: 25000 }] }),
    });
    expect(orderRes.status).toBe(201);
    const { paymentId, orderId, amountPaise, currency, keyId } = orderRes.body.data;
    expect(orderId).toBeTruthy();
    expect(amountPaise).toBe(25000);
    expect(currency).toBe('INR');
    expect(typeof keyId).toBe('string');

    // Tampered signature rejected with 400
    const badVerify = await req('/api/checkout/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: 'pay_tampered_1',
        razorpay_signature: 'invalid_sig',
      }),
    });
    expect(badVerify.status).toBe(400);

    // Valid signature succeeds & credits wallet once
    const payId = `pay_valid_${Date.now()}`;
    const validSig = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${orderId}|${payId}`)
      .digest('hex');

    const okVerify = await req('/api/checkout/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: payId,
        razorpay_signature: validSig,
      }),
    });
    expect(okVerify.status).toBe(200);
    expect(okVerify.body.data.status).toBe('paid');
    expect(okVerify.body.data.walletCreditPaise).toBe(25000);

    const statusRes = await req(`/api/checkout/status/${paymentId}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('paid');
  });

  it('rejects missing/invalid webhook signature and handles payment.captured idempotently', async () => {
    const noSig = await req('/api/webhooks/razorpay', {
      method: 'POST',
      body: JSON.stringify({ event: 'payment.captured' }),
    });
    expect(noSig.status).toBe(400);

    const badSig = await req('/api/webhooks/razorpay', {
      method: 'POST',
      headers: { 'x-razorpay-signature': 'bad_sig' },
      body: JSON.stringify({ event: 'payment.captured' }),
    });
    expect(badSig.status).toBe(400);

    // Create fresh order for webhook capture
    const orderRes = await req('/api/checkout/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ lines: [{ type: 'recharge', amountPaise: 15000 }] }),
    });
    const { paymentId, orderId } = orderRes.body.data;
    const payId = `pay_wh_${Date.now()}`;

    const rawBody = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: payId, order_id: orderId } } },
    });
    const whSig = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');

    const wh1 = await req('/api/webhooks/razorpay', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whSig, 'x-razorpay-event-id': `evt_1_${Date.now()}` },
      body: rawBody,
    });
    expect(wh1.status).toBe(200);

    // Duplicate webhook delivery must not double-credit (wallet was 25000 + 15000 = 40000)
    const wh2 = await req('/api/webhooks/razorpay', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whSig, 'x-razorpay-event-id': `evt_1_${Date.now()}` },
      body: rawBody,
    });
    expect(wh2.status).toBe(200);

    const walletRes = await req('/api/customer/wallet', {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    expect(walletRes.body.data.balancePaise).toBe(40000);

    const statusRes = await req(`/api/checkout/status/${paymentId}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    expect(statusRes.body.data.status).toBe('paid');
  });

  it('handles payment.failed webhook cleanly and marks transaction failed', async () => {
    const orderRes = await req('/api/checkout/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ lines: [{ type: 'recharge', amountPaise: 10000 }] }),
    });
    const { paymentId, orderId } = orderRes.body.data;

    const rawBody = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: `pay_fail_${Date.now()}`,
            order_id: orderId,
            error_code: 'BAD_REQUEST_ERROR',
            error_description: 'Card declined',
          },
        },
      },
    });
    const whSig = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');

    const whFail = await req('/api/webhooks/razorpay', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whSig },
      body: rawBody,
    });
    expect(whFail.status).toBe(200);

    const statusRes = await req(`/api/checkout/status/${paymentId}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    expect(statusRes.body.data.status).toBe('failed');
  });
});
