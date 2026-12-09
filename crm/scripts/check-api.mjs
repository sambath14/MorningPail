const base = process.env.API_URL || process.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function req(path, opts = {}) {
  const res = await fetch(`${base}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

const login = await req('/api/admin/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: 'admin@morningpail.in', password: 'Admin@123' }),
});
const token = login.json?.data?.token;
if (!token) {
  console.error('Admin login failed:', login);
  process.exit(1);
}

const headers = { Authorization: `Bearer ${token}` };

const customersRes = await req('/api/admin/customers?limit=5', { headers });
const firstCustomerId = customersRes.json?.data?.[0]?.id;
const ridersRes = await req('/api/admin/riders?limit=5', { headers });
const firstRiderId = ridersRes.json?.data?.[0]?.id;
const subsRes = await req('/api/admin/subscriptions?limit=5', { headers });
const firstSubId = subsRes.json?.data?.[0]?.id;
const complaintsRes = await req('/api/admin/complaints?limit=5', { headers });
const firstComplaintId = complaintsRes.json?.data?.[0]?.id;

const checks = [
  ['GET', '/api/admin/dashboard', ['totalRiders', 'totalCustomers', 'tomorrowOrders', 'todayDelivered', 'todayPending', 'todayNotDelivered', 'paymentsTodayPaise', 'totalWalletBalancePaise', 'unassignedCustomers', 'todayRoutes']],
  ['GET', '/api/admin/demand/tomorrow', ['date', 'locked', 'cutoffTime', 'summary', 'byRider', 'details']],
  ['GET', '/api/admin/customers', []],
  ...(firstCustomerId ? [
    ['GET', `/api/admin/customers/${firstCustomerId}`, ['customer', 'subscriptions', 'orders']],
    ['GET', `/api/admin/customers/${firstCustomerId}/ledger`, []],
    ['GET', `/api/admin/customers/${firstCustomerId}/payments`, []],
  ] : []),
  ['GET', '/api/admin/riders', []],
  ...(firstRiderId ? [['GET', `/api/admin/riders/${firstRiderId}`, ['id', 'name', 'phone', 'deliveredCount', 'notDeliveredCount', 'pendingToday', 'customerCount', 'activeSince', 'customers']]] : []),
  ['GET', '/api/admin/products', []],
  ['GET', '/api/admin/offers', []],
  ['GET', '/api/admin/payments', []],
  ['GET', '/api/admin/subscriptions', []],
  ...(firstSubId ? [['GET', `/api/admin/subscriptions/${firstSubId}`, ['id', 'items', 'schedule', 'skippedDates', 'perDeliveryPaise', 'monthlyCostPaise', 'walletDaysOfCover']]] : []),
  ['GET', '/api/admin/complaints', []],
  ...(firstComplaintId ? [['GET', `/api/admin/complaints/${firstComplaintId}`, ['id', 'role', 'raisedBy', 'type', 'text', 'status']]] : []),
  ['GET', '/api/admin/settings', ['orderCutoff', 'riderLockout']],
];

let failed = false;
console.log('Method | Endpoint | Status | Missing Fields');
console.log('---|---|---|---');
for (const [method, ep, required] of checks) {
  const { status, json } = await req(ep, { method, headers });
  const data = json?.data;
  const missing =
    data && !Array.isArray(data)
      ? required.filter((k) => !(k in data))
      : [];
  if (status < 200 || status >= 300 || missing.length > 0) failed = true;
  console.log(`${method} | ${ep} | ${status} | ${missing.length ? missing.join(', ') : 'none'}`);
}

// Write check: PATCH /api/admin/settings
const patchSettings = await req('/api/admin/settings', {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ orderCutoff: '20:00', riderLockout: '07:00' }),
});
console.log(`PATCH | /api/admin/settings | ${patchSettings.status} | ${patchSettings.json?.data?.orderCutoff === '20:00' ? 'none' : 'orderCutoff'}`);
if (patchSettings.status !== 200) failed = true;

if (failed) process.exit(1);
