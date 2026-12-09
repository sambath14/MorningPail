const base = process.env.VITE_API_URL || 'http://127.0.0.1:8000';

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
const checks = [
  ['/api/admin/dashboard', ['totalRiders', 'totalCustomers', 'todayRoutes']],
  ['/api/admin/demand/tomorrow', ['date', 'locked', 'summary', 'byRider', 'details']],
  ['/api/admin/customers', []],
  ['/api/admin/riders', []],
  ['/api/admin/products', []],
  ['/api/admin/offers', []],
  ['/api/admin/payments', []],
  ['/api/admin/settings', []],
  ['/api/admin/complaints', []],
];

console.log('Endpoint | Status | Missing Fields');
console.log('---|---|---');
for (const [ep, required] of checks) {
  const { status, json } = await req(ep, { headers });
  const data = json?.data;
  const missing =
    data && !Array.isArray(data)
      ? required.filter((k) => !(k in data))
      : [];
  console.log(`${ep} | ${status} | ${missing.length ? missing.join(', ') : 'none'}`);
}
