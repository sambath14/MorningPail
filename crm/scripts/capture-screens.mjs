import { execSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const outDir = path.resolve('..', 'test-artifacts', 'crm');
fs.mkdirSync(outDir, { recursive: true });

execSync('npm run build', { stdio: 'inherit' });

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

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const errors = [];
const badUrlPattern = /(undefined|null|\[object)/i;
const badTextPattern = /\b(undefined|NaN|null)\b|\[object Object\]/;

function checkUrl(url) {
  const afterHost = url.replace(/^https?:\/\/[^/]+/, '');
  if (badUrlPattern.test(afterHost) || afterHost.includes('//')) {
    errors.push(`Bad request URL: ${url}`);
  }
}

async function checkVisibleText(page, label) {
  const text = await page.evaluate(() => document.body?.innerText ?? '');
  const match = text.match(badTextPattern);
  if (match) {
    errors.push(`Bad visible text "${match[0]}" on ${label}`);
  }
}

try {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    userDataDir: '/tmp/mp-chrome-profile',
    args: ['--no-sandbox', '--disable-crash-reporter', '--disable-gpu'],
    defaultViewport: { width: 1440, height: 900 },
  });

  const page = await browser.newPage();
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => {
    errors.push(`requestfailed: ${req.url()} (${req.failure()?.errorText})`);
  });
  page.on('request', (req) => checkUrl(req.url()));
  page.on('response', (res) => {
    if (res.status() < 200 || res.status() >= 300) {
      errors.push(`HTTP ${res.status()} on ${res.url()}`);
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  // 1. Login page
  await page.goto(`${baseUrl}/#/login`, { waitUntil: 'networkidle2' });
  await checkVisibleText(page, '#/login');
  await page.screenshot({ path: path.join(outDir, '01-login.png'), fullPage: true });

  // 2. Authenticate via live Backend & store token
  const loginRes = await fetch('http://127.0.0.1:8000/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@morningpail.in', password: 'Admin@123' }),
  });
  const loginJson = await loginRes.json();
  const token = loginJson?.data?.token || loginJson?.token;
  if (!token) {
    throw new Error(`Admin login failed: ${JSON.stringify(loginJson)}`);
  }
  await page.evaluate((t) => {
    localStorage.setItem('morningpail_admin_token', t);
  }, token);

  // 3. Visit every CRM route
  const routes = [
    ['02-dashboard.png', '#/dashboard'],
    ['03-tomorrow-demand.png', '#/tomorrow-demand'],
    ['04-customers.png', '#/customers'],
    ['05-riders.png', '#/riders'],
    ['06-products.png', '#/products'],
    ['07-offers.png', '#/offers'],
    ['08-payments.png', '#/payments'],
    ['09-support.png', '#/support'],
    ['10-configure.png', '#/configure'],
  ];

  for (const [filename, hash] of routes) {
    await page.goto(`${baseUrl}/${hash}`, { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 600));
    await checkVisibleText(page, hash);
    await page.screenshot({ path: path.join(outDir, filename), fullPage: true });
    console.log('Captured:', filename);
  }

  // 4. Open a customer, assign a rider
  await page.goto(`${baseUrl}/#/customers`, { waitUntil: 'networkidle2' });
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('View'),
    );
    btn?.click();
  });
  await page.waitForFunction(() => window.location.hash.startsWith('#/customers/'), { timeout: 5000 });
  await new Promise((r) => setTimeout(r, 500));
  await checkVisibleText(page, 'customer-details');

  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Assign Rider'),
    );
    btn?.click();
  });
  await page.waitForSelector('[role="dialog"]');
  await page.click('[role="dialog"] button[type="submit"]');
  await new Promise((r) => setTimeout(r, 600));
  await checkVisibleText(page, 'customer-assign-rider');
  console.log('Verified: customer open & assign rider');

  // 5. Open a rider, unassign a customer (if assigned customers exist)
  await page.goto(`${baseUrl}/#/riders`, { waitUntil: 'networkidle2' });
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('View'),
    );
    btn?.click();
  });
  await page.waitForFunction(() => window.location.hash.startsWith('#/riders/'), { timeout: 5000 });
  await new Promise((r) => setTimeout(r, 500));
  await checkVisibleText(page, 'rider-details');

  const hasUnassign = await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Unassign'),
    );
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  });
  if (hasUnassign) {
    await new Promise((r) => setTimeout(r, 600));
    await checkVisibleText(page, 'rider-unassign');
  }
  console.log('Verified: rider open & unassign customer');

  // 6. Logout
  await page.evaluate(() => {
    localStorage.clear();
    window.location.hash = '#/login';
  });
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: path.join(outDir, '99-logged-out.png'), fullPage: true });
  console.log('Captured: 99-logged-out.png');

  await browser.close();

  if (errors.length > 0) {
    console.error('Errors detected:', errors);
    process.exitCode = 1;
  } else {
    console.log('All capture-screens checks passed with 0 errors');
  }
} finally {
  server.close();
}
