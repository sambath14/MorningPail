import crypto from 'crypto';
import http from 'http';
import dotenv from 'dotenv';

dotenv.config();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const TINY_PNG_BASE64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, status: ok ? 'PASS' : 'FAIL', detail });
  if (!ok) console.error(`FAIL [${name}]: ${detail}`);
}

function assertNoSnakeCase(obj, path = 'root') {
  if (obj === null || obj === undefined || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertNoSnakeCase(v, `${path}[${i}]`));
    return;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k.includes('_')) {
      throw new Error(`Snake_case key '${k}' found at ${path}.${k}`);
    }
    if ((k === 'id' || k === 'stopId') && typeof v === 'string' && !UUID_RE.test(v)) {
      throw new Error(`Invalid UUID '${v}' at ${path}.${k}`);
    }
    if ((k === 'createdAt' || k === 'updatedAt' || k === 'serverTime') && typeof v === 'string' && !ISO_RE.test(v)) {
      throw new Error(`Non-ISO timestamp '${v}' at ${path}.${k}`);
    }
    assertNoSnakeCase(v, `${path}.${k}`);
  }
}

async function req(baseUrl, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  let server = null;
  let baseUrl = process.env.API_URL;
  let pool = null;

  if (!baseUrl) {
    const appMod = await import('../dist/app.js');
    const dbMod = await import('../dist/config/db.js');
    pool = dbMod.pool;
    const expressApp = appMod.default?.default ?? appMod.default;
    server = http.createServer(expressApp);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }

  let originalSettings = null;
  let adminToken = '';
  const createdUserPhones = [];

  try {
    // Admin login & save original settings
    const adminLogin = await req(baseUrl, '/api/admin/auth/login', {
      method: 'POST',
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    });
    adminToken = adminLogin.json?.data?.token;
    const origSetRes = await req(baseUrl, '/api/admin/settings', { token: adminToken });
    originalSettings = origSetRes.json?.data;

    // --- FLOW A: New customer -> location -> home -> preview -> checkout -> verify (twice) ---
    const phoneA = `99990000${String(Math.floor(10 + Math.random() * 89))}`;
    createdUserPhones.push(phoneA);
    const loginA = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { phone: phoneA, otp: process.env.MOCK_OTP, role: 'customer', name: 'Test Mobile A' },
    });
    const tokenA = loginA.json?.data?.token;
    const custAId = loginA.json?.data?.user?.id;
    assertNoSnakeCase(loginA.json, 'loginA');
    record('Flow A: Customer OTP login', loginA.status === 200 && Boolean(tokenA));

    const profA = await req(baseUrl, '/api/customer/profile', {
      method: 'PATCH',
      token: tokenA,
      body: { address: '100 Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408, deliveryInstructions: 'Ring bell' },
    });
    assertNoSnakeCase(profA.json, 'profileA');
    record('Flow A: Save customer profile & location', profA.status === 200 && profA.json?.data?.locationConfirmed === true);

    const [timeRes, prodsRes, offersRes, setRes, streakRes] = await Promise.all([
      req(baseUrl, '/api/time'),
      req(baseUrl, '/api/products'),
      req(baseUrl, '/api/offers'),
      req(baseUrl, '/api/settings'),
      req(baseUrl, '/api/streak', { token: tokenA }),
    ]);
    assertNoSnakeCase(timeRes.json, 'time');
    assertNoSnakeCase(prodsRes.json, 'products');
    assertNoSnakeCase(offersRes.json, 'offers');
    assertNoSnakeCase(setRes.json, 'settings');
    assertNoSnakeCase(streakRes.json, 'streak');
    record('Flow A: Home data (time, products, offers, settings, streak)', [timeRes, prodsRes, offersRes, setRes, streakRes].every((r) => r.status === 200));

    const cowMilk = prodsRes.json.data.find((p) => p.name.includes('Cow Milk')) || prodsRes.json.data[0];
    const expectedSubTotal = 28 * 1 * cowMilk.pricePaise;
    const prevA = await req(baseUrl, '/api/cart/preview', {
      method: 'POST',
      token: tokenA,
      body: { lines: [{ type: 'subscription', productId: cowMilk.id, qty: 1, frequency: 'daily', planDays: 28 }] },
    });
    assertNoSnakeCase(prevA.json, 'previewA');
    record('Flow A: Cart preview 28-day daily subscription', prevA.status === 200 && prevA.json?.data?.subscriptionTotalPaise === expectedSubTotal, `got ${prevA.json?.data?.subscriptionTotalPaise}`);

    const orderA = await req(baseUrl, '/api/checkout/create-order', {
      method: 'POST',
      token: tokenA,
      body: {
        lines: [{ type: 'subscription', productId: cowMilk.id, qty: 1, frequency: 'daily', planDays: 28 }],
        expectedPayablePaise: expectedSubTotal,
      },
    });
    assertNoSnakeCase(orderA.json, 'orderA');
    record('Flow A: Create checkout order', orderA.status === 201 && Boolean(orderA.json?.data?.orderId));

    const fakePayIdA = `pay_test_${Date.now()}`;
    const sigA = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderA.json.data.orderId}|${fakePayIdA}`)
      .digest('hex');

    const ver1 = await req(baseUrl, '/api/checkout/verify', {
      method: 'POST',
      token: tokenA,
      body: { razorpayOrderId: orderA.json.data.orderId, razorpayPaymentId: fakePayIdA, razorpaySignature: sigA },
    });
    const ver2 = await req(baseUrl, '/api/checkout/verify', {
      method: 'POST',
      token: tokenA,
      body: { razorpayOrderId: orderA.json.data.orderId, razorpayPaymentId: fakePayIdA, razorpaySignature: sigA },
    });
    const walletAfterA = await req(baseUrl, '/api/customer/wallet', { token: tokenA });
    const subsAfterA = await req(baseUrl, '/api/customer/subscriptions', { token: tokenA });
    assertNoSnakeCase(walletAfterA.json, 'walletA');
    assertNoSnakeCase(subsAfterA.json, 'subsA');
    record(
      'Flow A: Verify credits wallet once & activates subscription',
      ver1.status === 200 &&
        ver2.status === 200 &&
        walletAfterA.json?.data?.balancePaise === expectedSubTotal &&
        subsAfterA.json?.data?.some((s) => s.status === 'active')
    );

    // --- FLOW B: One-time purchase -> no wallet change -> cancel -> refund once ---
    const phoneB = `99990000${String(Math.floor(10 + Math.random() * 89))}`;
    createdUserPhones.push(phoneB);
    const loginB = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { phone: phoneB, otp: process.env.MOCK_OTP, role: 'customer', name: 'Test Mobile B' },
    });
    const tokenB = loginB.json.data.token;
    await req(baseUrl, '/api/customer/profile', {
      method: 'PATCH',
      token: tokenB,
      body: { address: '200 Koramangala, Bengaluru', lat: 12.9352, lng: 77.6245 },
    });
    // Ensure cutoff is in the future ('23:59') so tomorrow's order is cancellable
    await req(baseUrl, '/api/admin/settings', {
      method: 'PUT',
      token: adminToken,
      body: { orderCutoff: '23:59' },
    });

    const orderB = await req(baseUrl, '/api/checkout/create-order', {
      method: 'POST',
      token: tokenB,
      body: { lines: [{ type: 'one_time', productId: cowMilk.id, qty: 2 }] },
    });
    const fakePayIdB = `pay_ot_${Date.now()}`;
    const sigB = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderB.json.data.orderId}|${fakePayIdB}`)
      .digest('hex');
    await req(baseUrl, '/api/checkout/verify', {
      method: 'POST',
      token: tokenB,
      body: { razorpayOrderId: orderB.json.data.orderId, razorpayPaymentId: fakePayIdB, razorpaySignature: sigB },
    });
    const walletMidB = await req(baseUrl, '/api/customer/wallet', { token: tokenB });
    const ordersListB = await req(baseUrl, '/api/customer/orders', { token: tokenB });
    assertNoSnakeCase(ordersListB.json, 'ordersB');
    const otId = ordersListB.json.data[0]?.id;
    const cancelB = await req(baseUrl, `/api/customer/orders/${otId}/cancel`, { method: 'POST', token: tokenB });
    const walletEndB = await req(baseUrl, '/api/customer/wallet', { token: tokenB });
    record(
      'Flow B: One-time no wallet touch on pay, refund once on cancel',
      walletMidB.json.data.balancePaise === 0 &&
        cancelB.status === 200 &&
        walletEndB.json.data.balancePaise === cowMilk.pricePaise * 2
    );

    // --- FLOW C: Skip before cutoff vs after cutoff effectiveFrom ---
    const subAId = subsAfterA.json.data[0].id;
    const subStart = subsAfterA.json.data[0].startDate;
    const skipBefore = await req(baseUrl, `/api/customer/subscriptions/${subAId}/skip`, {
      method: 'POST',
      token: tokenA,
      body: { skipDate: subStart },
    });
    await req(baseUrl, '/api/admin/settings', {
      method: 'PUT',
      token: adminToken,
      body: { orderCutoff: '00:01' },
    });
    const prevAfterCutoff = await req(baseUrl, '/api/cart/preview', {
      method: 'POST',
      token: tokenA,
      body: { lines: [{ type: 'one_time', productId: cowMilk.id, qty: 1 }] },
    });
    const todayIST = timeRes.json.data.serverTime.slice(0, 10);
    const effAfter = prevAfterCutoff.json?.data?.lines?.[0]?.effectiveFrom;
    record(
      'Flow C: Cutoff shifts effectiveFrom to day after tomorrow',
      skipBefore.status === 200 && effAfter > todayIST && effAfter !== subStart
    );

    // --- FLOW D: Rider route, delivered with photo, duplicate, wrong rider, lockout ---
    const riderLogin = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { phone: '9800000001', otp: process.env.MOCK_OTP, role: 'rider' },
    });
    const riderToken = riderLogin.json.data.token;
    const riderId = riderLogin.json.data.user.id;
    const rider2Login = await req(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { phone: '9800000002', otp: process.env.MOCK_OTP, role: 'rider' },
    });
    const rider2Token = rider2Login.json.data.token;

    // Assign customer A to rider 1 and set subscription start_date to today so a stop exists today
    await req(baseUrl, `/api/admin/customers/${custAId}/rider`, {
      method: 'PATCH',
      token: adminToken,
      body: { riderId },
    });
    if (pool) {
      await pool.query(`UPDATE subscriptions SET start_date = $1 WHERE id = $2`, [todayIST, subAId]);
    }
    await req(baseUrl, '/api/admin/settings', {
      method: 'PUT',
      token: adminToken,
      body: { riderLockout: '23:59' },
    });

    const routeRes = await req(baseUrl, '/api/rider/route', { token: riderToken });
    assertNoSnakeCase(routeRes.json, 'riderRoute');
    const stopA = routeRes.json.data.stops.find((s) => s.customer.phone === phoneA);
    record('Flow D: Rider route has lazy stop for customer A', routeRes.status === 200 && Boolean(stopA));

    if (stopA) {
      const actId = `act_${Date.now()}`;
      const deviceTime = new Date().toISOString();
      const deliv1 = await req(baseUrl, `/api/rider/stops/${stopA.stopId}/delivered`, {
        method: 'POST',
        token: riderToken,
        body: { clientActionId: actId, photoBase64: TINY_PNG_BASE64, lat: 12.97, lng: 77.64, deviceTime, offsetMs: 0 },
      });
      const delivDup = await req(baseUrl, `/api/rider/stops/${stopA.stopId}/delivered`, {
        method: 'POST',
        token: riderToken,
        body: { clientActionId: actId, photoBase64: TINY_PNG_BASE64, deviceTime, offsetMs: 0 },
      });
      const walletPostDeliv = await req(baseUrl, '/api/customer/wallet', { token: tokenA });
      record(
        'Flow D: Delivered debits wallet once & duplicate clientActionId returns duplicate',
        deliv1.json?.data?.result === 'accepted' &&
          delivDup.json?.data?.result === 'duplicate' &&
          walletPostDeliv.json?.data?.balancePaise === expectedSubTotal - cowMilk.pricePaise
      );

      const wrongRider = await req(baseUrl, `/api/rider/stops/${stopA.stopId}/delivered`, {
        method: 'POST',
        token: rider2Token,
        body: { clientActionId: `act_wrong_${Date.now()}`, photoBase64: TINY_PNG_BASE64, deviceTime, offsetMs: 0 },
      });
      record('Flow D: Another rider stop rejected', wrongRider.json?.data?.result === 'rejected');
    }

    // Set lockout to past ('00:01') -> delivered rejected with 'missed delivery window'
    await req(baseUrl, '/api/admin/settings', {
      method: 'PUT',
      token: adminToken,
      body: { riderLockout: '00:01' },
    });
    const routeLocked = await req(baseUrl, '/api/rider/route', { token: riderToken });
    const anyStop = routeLocked.json?.data?.stops?.[0];
    if (anyStop) {
      const lateDeliv = await req(baseUrl, `/api/rider/stops/${anyStop.stopId}/delivered`, {
        method: 'POST',
        token: riderToken,
        body: {
          clientActionId: `act_late_${Date.now()}`,
          photoBase64: TINY_PNG_BASE64,
          deviceTime: new Date().toISOString(),
          offsetMs: 0,
        },
      });
      record(
        'Flow D: Past lockout rejects delivered with missed delivery window',
        lateDeliv.json?.data?.result === 'rejected' &&
          lateDeliv.json?.data?.reason === 'missed delivery window'
      );
    }
  } finally {
    if (originalSettings && adminToken) {
      await req(baseUrl, '/api/admin/settings', {
        method: 'PUT',
        token: adminToken,
        body: {
          orderCutoff: originalSettings.orderCutoff,
          riderLockout: originalSettings.riderLockout,
        },
      }).catch(() => {});
    }
    if (pool) {
      for (const ph of createdUserPhones) {
        const u = await pool.query(`SELECT id FROM users WHERE phone = $1 AND role = 'customer'`, [ph]);
        if (u.rows[0]) {
          const cid = u.rows[0].id;
          await pool.query(`DELETE FROM delivery_proofs WHERE delivery_id IN (SELECT id FROM deliveries WHERE customer_id = $1)`, [cid]).catch(() => {});
          await pool.query(`DELETE FROM deliveries WHERE customer_id = $1`, [cid]).catch(() => {});
          await pool.query(`DELETE FROM one_time_orders WHERE customer_id = $1`, [cid]).catch(() => {});
          await pool.query(`DELETE FROM offer_usages WHERE customer_id = $1`, [cid]).catch(() => {});
          await pool.query(`DELETE FROM payment_transactions WHERE customer_id = $1`, [cid]).catch(() => {});
          await pool.query(`DELETE FROM users WHERE id = $1`, [cid]).catch(() => {});
        }
      }
      await pool.end().catch(() => {});
    }
    if (server) {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
    }
  }

  console.log('\n=== MOBILE API CHECK MATRIX ===');
  for (const r of results) {
    console.log(`${r.status.padEnd(4)} | ${r.name}${r.detail ? ` (${r.detail})` : ''}`);
  }
  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
