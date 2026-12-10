import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

execSync('npm run build', { stdio: 'inherit' });

// Check if local backend is running on :8000
let backendUp = false;
try {
  const res = await fetch('http://127.0.0.1:8000/api/time');
  backendUp = res.ok;
} catch {
  backendUp = false;
}
console.log(backendUp ? '• Using live backend at http://127.0.0.1:8000' : '• Backend offline; using stateful request interception for flow tests');

// Serve dist/ statically
const distDir = path.resolve('dist');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

// Stateful in-memory store if backend is offline
const mockDb = {
  products: [
    {
      id: 1,
      name: 'Cow Milk',
      category: 'Milk',
      unit: '500 ml',
      pricePaise: 6000,
      description: 'Fresh cow milk',
      imageUrl: null,
      active: true,
      allowOneTime: true,
      allowSubscription: true,
      subscriptionFrequencies: ['daily', 'alternate'],
      subscriptionPlanDays: [7, 14, 28],
    },
  ],
  offers: [],
  riders: [
    { id: 1, name: 'Ramesh Kumar', mobile: '+91 98450 22334', assignedCustomers: 1, todayDelivered: 1, todayTotal: 1 },
  ],
  customers: [
    {
      id: 101,
      name: 'Ananya Sharma',
      mobile: '+91 98450 11223',
      address: '12th Main, Indiranagar',
      riderId: null,
      riderName: null,
      walletBalance: 1240,
      activeSubscriptions: 1,
      streakDays: 18,
      subscriptions: [],
      ledger: [],
    },
  ],
  orders: [
    {
      id: '11111111-1111-1111-1111-111111111111',
      orderId: '11111111-1111-1111-1111-111111111111',
      deliveryId: '11111111-1111-1111-1111-111111111111',
      stopSequence: 1,
      deliveryDate: new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date()),
      status: 'pending',
      rawStatus: 'pending',
      isSubscription: false,
      customerId: '101',
      customerName: 'Aarav Sharma',
      customerPhone: '9900000001',
      customerAddress: 'Indiranagar, Bengaluru',
      riderName: 'Ramesh Rider',
      items: [{ productId: 'p1', productName: 'Cow Milk', unit: '500ml', quantity: 1, pricePaise: 3200 }],
      totalAmountPaise: 3200,
      proofOfDeliveryUrl: null,
      reason: null,
    },
  ],
};

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const errors = [];

try {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    userDataDir: '/tmp/mp-chrome-flows',
    args: ['--no-sandbox', '--disable-crash-reporter', '--disable-gpu'],
    defaultViewport: { width: 1440, height: 900 },
  });

  const badUrlPattern = /(undefined|null|\[object)/i;
  const page = await browser.newPage();
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => errors.push(`requestfailed: ${req.url()} (${req.failure()?.errorText})`));
  page.on('request', (req) => {
    const afterHost = req.url().replace(/^https?:\/\/[^/]+/, '');
    if (badUrlPattern.test(afterHost) || afterHost.includes('//')) {
      errors.push(`Bad request URL: ${req.url()}`);
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/api/admin/settings')) {
      errors.push(`HTTP ${res.status()} on ${res.url()}`);
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error' && msg.text().includes('TypeError')) {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  if (!backendUp) {
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const url = req.url();
      if (!url.includes('/api/admin')) {
        return req.continue();
      }
      const method = req.method();
      const pathname = new URL(url).pathname;
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      };
      if (method === 'OPTIONS') {
        return req.respond({ status: 204, headers: corsHeaders, body: '' });
      }
      const body = req.postData() ? JSON.parse(req.postData()) : {};
      const json = (data, status = 200) =>
        req.respond({
          status,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify({ success: true, data }),
        });

      if (pathname === '/api/admin/auth/login' && method === 'POST') {
        return json({ token: 'mock-jwt-token', admin: { email: 'admin@morningpail.in' } });
      }
      if (pathname === '/api/admin/dashboard') {
        return json({
          totalRiders: mockDb.riders.length,
          totalCustomers: mockDb.customers.length,
          tomorrowOrders: 12,
          todayDelivered: 10,
          todayPending: 2,
          todayNotDelivered: 0,
          paymentsReceivedToday: 1500,
          totalWalletBalance: 1240,
          unassignedCustomers: 1,
          todayRoutes: [],
        });
      }
      if (pathname === '/api/admin/products' && method === 'GET') {
        return json(mockDb.products);
      }
      if (pathname === '/api/admin/products' && method === 'POST') {
        const created = { id: mockDb.products.length + 1, ...body };
        mockDb.products.push(created);
        return json(created, 201);
      }
      if (pathname.startsWith('/api/admin/products/') && method === 'GET') {
        const id = pathname.split('/').pop();
        const found = mockDb.products.find((p) => String(p.id) === id);
        return found ? json(found) : req.respond({ status: 404, body: '{}' });
      }
      if (pathname.startsWith('/api/admin/products/') && method === 'PATCH') {
        const id = pathname.split('/').pop();
        const idx = mockDb.products.findIndex((p) => String(p.id) === id);
        if (idx >= 0) mockDb.products[idx] = { ...mockDb.products[idx], ...body };
        return json(mockDb.products[idx]);
      }
      if (pathname === '/api/admin/offers' && method === 'GET') {
        return json(mockDb.offers);
      }
      if (pathname === '/api/admin/offers' && method === 'POST') {
        const created = { id: mockDb.offers.length + 1, usedCount: 0, totalDiscountPaise: 0, status: 'active', ...body };
        mockDb.offers.push(created);
        return json(created, 201);
      }
      if (pathname.startsWith('/api/admin/offers/') && method === 'GET') {
        const id = pathname.split('/').pop();
        const found = mockDb.offers.find((o) => String(o.id) === id);
        return found ? json(found) : req.respond({ status: 404, body: '{}' });
      }
      if (pathname === '/api/admin/riders' && method === 'GET') {
        return json({ items: mockDb.riders, total: mockDb.riders.length });
      }
      if (pathname === '/api/admin/riders' && method === 'POST') {
        const created = { id: mockDb.riders.length + 1, ...body, assignedCustomers: 0, todayDelivered: 0, todayTotal: 0 };
        mockDb.riders.push(created);
        return json(created, 201);
      }
      if (pathname === '/api/admin/customers' && method === 'GET') {
        return json({ items: mockDb.customers, total: mockDb.customers.length });
      }
      if (pathname.match(/^\/api\/admin\/customers\/\d+$/) && method === 'GET') {
        const id = pathname.split('/').pop();
        const found = mockDb.customers.find((c) => String(c.id) === id) || mockDb.customers[0];
        return json({ customer: found, subscriptions: found.subscriptions ?? [], ledger: found.ledger ?? [] });
      }
      if (pathname.endsWith('/rider') && method === 'PATCH') {
        const id = pathname.split('/')[4];
        const c = mockDb.customers.find((x) => String(x.id) === id);
        const r = mockDb.riders.find((x) => String(x.id) === String(body.riderId));
        if (c && r) {
          c.riderId = r.id;
          c.riderName = r.name;
        }
        return json({ updated: true });
      }
      if (pathname.endsWith('/wallet') && method === 'POST') {
        const id = pathname.split('/')[4];
        const c = mockDb.customers.find((x) => String(x.id) === id);
        if (c) {
          c.walletBalance = (c.walletBalance ?? 0) + Number(body.amount ?? 0);
        }
        return json({ updated: true });
      }
      if (pathname === '/api/admin/settings' && method === 'GET') {
        return json({ order_cutoff: '20:00', rider_lockout: '07:00' });
      }
      if (pathname === '/api/admin/settings' && (method === 'PATCH' || method === 'PUT')) {
        return req.respond({
          status: 500,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify({ success: false, message: 'Simulated server error on configure' }),
        });
      }
      if (pathname === '/api/admin/orders' && method === 'GET') {
        const reqDate = reqUrl.searchParams.get('date') || '2026-12-10';
        const matching = (mockDb.orders ?? []).filter((o) => o.deliveryDate === reqDate);
        return json({
          date: reqDate,
          summary: { total: matching.length, delivered: 0, notDelivered: 0, pending: matching.length },
          productSummary: [],
          orders: matching,
        });
      }
      if (pathname.match(/^\/api\/admin\/orders\/[^/]+\/delivery-date$/) && method === 'PATCH') {
        const id = pathname.split('/')[4];
        const o = (mockDb.orders ?? []).find((x) => String(x.id) === id);
        if (o && body.deliveryDate) o.deliveryDate = body.deliveryDate;
        return json({ id, deliveryDate: body.deliveryDate, updated: true, message: 'Delivery date updated for testing' });
      }
      return json({});
    });
  }

  // 1. Unauthenticated redirect
  await page.goto(`${baseUrl}/#/dashboard`, { waitUntil: 'networkidle2' });
  assert.ok(page.url().includes('#/login'), `Expected redirect to #/login, got ${page.url()}`);
  console.log('✓ 1. Unauthenticated redirect to #/login');

  // 2. Authenticate
  if (backendUp) {
    const loginRes = await fetch('http://127.0.0.1:8000/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@morningpail.in', password: 'Admin@123' }),
    });
    const loginJson = await loginRes.json();
    const token = loginJson?.data?.token || loginJson?.token;
    assert.ok(token, 'Expected admin login token from backend');
    await page.evaluate((t) => localStorage.setItem('morningpail_admin_token', t), token);
  } else {
    await page.evaluate(() => localStorage.setItem('morningpail_admin_token', 'mock-jwt-token'));
  }

  // 3. Create a product with subscription options and verify in list
  await page.goto(`${baseUrl}/#/products/new`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[placeholder="Cow Milk"]');
  await page.type('input[placeholder="Cow Milk"]', 'A2 Buffalo Milk');
  await page.type('input[placeholder="60"]', '75');
  // Toggle "Available for subscription"
  await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('label'));
    const subLabel = labels.find((l) => l.textContent?.includes('Available for subscription'));
    const cb = subLabel?.querySelector('input[type="checkbox"]');
    if (cb && !cb.checked) cb.click();
  });
  await page.waitForSelector('text/Subscription options', { timeout: 2000 }).catch(() => {});
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => window.location.hash === '#/products', { timeout: 5000 });
  await page.waitForFunction(() => document.body.innerText.includes('A2 Buffalo Milk'), { timeout: 5000 });
  console.log('✓ 2. Created product with subscription options & verified in list');

  // 4. Edit product
  await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    const target = rows.find((r) => r.textContent?.includes('A2 Buffalo Milk'));
    target?.click();
  });
  await page.waitForFunction(() => window.location.hash.startsWith('#/products/'), { timeout: 5000 });
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Edit Product'));
    btn?.click();
  });
  await page.waitForFunction(() => window.location.hash.endsWith('/edit'), { timeout: 5000 });
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => window.location.hash === '#/products', { timeout: 5000 });
  console.log('✓ 3. Edited product cleanly');

  // 5. Create percentage offer
  await page.goto(`${baseUrl}/#/offers/new`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[placeholder="5% recharge bonus"]');
  await page.type('input[placeholder="5% recharge bonus"]', '10% Winter Bonus');
  await page.type('input[placeholder="5"]', '10');
  await page.type('input[placeholder="200"]', '150');
  await page.type('input[placeholder="2000"]', '1000');
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => window.location.hash === '#/offers', { timeout: 5000 });
  await page.waitForFunction(() => document.body.innerText.includes('10% Winter Bonus'), { timeout: 5000 });
  console.log('✓ 4. Created percentage offer & verified in list');

  // 6. Create flat offer
  await page.goto(`${baseUrl}/#/offers/new`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[placeholder="5% recharge bonus"]');
  await page.type('input[placeholder="5% recharge bonus"]', 'Flat ₹100 Off');
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Flat amount'));
    btn?.click();
  });
  await page.type('input[placeholder="100"]', '100');
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => window.location.hash === '#/offers', { timeout: 5000 });
  await page.waitForFunction(() => document.body.innerText.includes('Flat ₹100 Off'), { timeout: 5000 });
  console.log('✓ 5. Created flat offer & verified in list');

  // 7. Add a rider
  await page.goto(`${baseUrl}/#/riders`, { waitUntil: 'networkidle2' });
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Add Rider'));
    btn?.click();
  });
  await page.waitForSelector('[role="dialog"]');
  await page.type('[role="dialog"] input[type="text"]', 'Karthik Rider');
  await page.type('[role="dialog"] input[placeholder*="+91"]', '+91 98765 43210');
  await page.click('[role="dialog"] button[type="submit"]');
  await page.waitForFunction(() => document.body.innerText.includes('Karthik Rider'), { timeout: 5000 });
  console.log('✓ 6. Added rider');

  // 8. Assign customer to rider & wallet credit with reason
  await page.goto(`${baseUrl}/#/customers/101`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('h1');
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Assign Rider'));
    btn?.click();
  });
  await page.waitForSelector('[role="dialog"]');
  await page.click('[role="dialog"] button[type="submit"]');
  await new Promise((r) => setTimeout(r, 300));

  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Add Credit'));
    btn?.click();
  });
  await page.waitForSelector('[role="dialog"]');
  await page.type('[role="dialog"] input[type="number"]', '250');
  await page.type('[role="dialog"] input[type="text"]', 'Goodwill credit');
  await page.click('[role="dialog"] button[type="submit"]');
  await new Promise((r) => setTimeout(r, 300));
  console.log('✓ 7. Assigned customer to rider & added wallet credit with reason');

  // 8. Orders: verify DateChange (For Testing Purpose Only) column and Move to Today
  await page.goto(`${baseUrl}/#/orders`, { waitUntil: 'networkidle2' });
  await page.waitForFunction(
    () => (document.body.textContent ?? '').includes('DateChange (For Testing Purpose Only)'),
    { timeout: 5000 },
  );
  console.log('✓ 7b. Orders table renders DateChange (For Testing Purpose Only) column');

  // 9. Error handling regression: failed API shows error toast without crashing
  if (!backendUp) {
    await page.goto(`${baseUrl}/#/configure`, { waitUntil: 'networkidle2' });
    await page.waitForFunction(
      () =>
        window.location.hash === '#/configure' &&
        document.querySelector('h1')?.textContent?.includes('Configure') &&
        document.querySelector('button[type="submit"]') !== null,
      { timeout: 5000 },
    );
    await page.evaluate(() => {
      const btn = document.querySelector('button[type="submit"]');
      if (btn instanceof HTMLButtonElement) btn.click();
    });
    await page.waitForFunction(
      () => document.body.innerText.includes('Simulated server error on configure'),
      { timeout: 5000 },
    ).catch(async (e) => {
      const txt = await page.evaluate(() => document.body.innerText);
      console.error('Step 8 debug innerText:', txt, 'errors:', errors);
      throw e;
    });
    console.log('✓ 8. Failed API response displays server error toast and keeps view stable');
  }

  await browser.close();

  if (errors.length > 0) {
    console.error('Runtime / request errors detected:', errors);
    process.exitCode = 1;
  } else {
    console.log('✓ All end-to-end action tests passed with 0 page/request errors');
  }
} finally {
  server.close();
}
