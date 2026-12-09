import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const outDir = path.resolve('..', 'test-artifacts', 'crm');
fs.mkdirSync(outDir, { recursive: true });

execSync('npm run build', { stdio: 'inherit' });

const preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--host', '127.0.0.1'], {
  stdio: 'ignore',
});

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
await new Promise((r) => setTimeout(r, 1500));

const errors = [];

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
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  page.on('response', (res) => {
    const url = res.url();
    if (url.includes('/api/')) {
      if (url.includes('undefined') || url.includes('/null') || url.includes('[object')) {
        errors.push(`bad URL: ${url}`);
      }
      if (res.status() >= 400) {
        errors.push(`HTTP ${res.status()} on ${url}`);
      }
    }
  });

  // 1. Login page
  await page.goto('http://127.0.0.1:4173/#/login', { waitUntil: 'networkidle2' });
  await page.screenshot({ path: path.join(outDir, '01-login.png'), fullPage: true });

  // 2. Authenticate via live Backend & store token
  const loginRes = await fetch('http://127.0.0.1:8000/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@morningpail.in', password: 'Admin@123' }),
  });
  const loginJson = await loginRes.json();
  const token = loginJson?.data?.token;
  if (!token) {
    throw new Error(`Admin login failed: ${JSON.stringify(loginJson)}`);
  }
  await page.evaluate((t) => {
    localStorage.setItem('morningpail_admin_token', t);
  }, token);

  // 3. Visit every CRM route and assert clean visible text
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
    await page.goto(`http://127.0.0.1:4173/${hash}`, { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 600));
    const badText = await page.evaluate(() => {
      const txt = document.body.innerText || '';
      for (const bad of ['undefined', 'NaN', '[object Object]']) {
        if (txt.includes(bad)) return bad;
      }
      return null;
    });
    if (badText) {
      errors.push(`Visible text on ${hash} contains "${badText}"`);
    }
    await page.screenshot({ path: path.join(outDir, filename), fullPage: true });
    console.log('Captured:', filename);
  }

  // 4. Logout
  await page.evaluate(() => {
    localStorage.clear();
    window.location.hash = '#/login';
  });
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: path.join(outDir, '99-logged-out.png'), fullPage: true });
  console.log('Captured: 99-logged-out.png');

  await browser.close();

  if (errors.length > 0) {
    console.error('Runtime/UI errors detected:', errors);
    process.exitCode = 1;
  }
} finally {
  preview.kill();
}
