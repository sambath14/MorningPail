import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { addDaysIST, getISTDateString, isAfterCutoffIST } from '../utils/istTime';
import { getSetting } from '../repositories/settings.repo';
import { isScheduledDeliveryDate, Frequency } from './subscription.service';
import { OfferRow, toAdminOfferDto } from './offer.service';

export async function getDashboardStats() {
  const today = getISTDateString();
  const tomorrow = addDaysIST(today, 1);

  const [
    ridersRes,
    customersRes,
    unassignedRes,
    todayDelivRes,
    paymentsRes,
    walletRes,
    tomorrowOrdersRes,
  ] = await Promise.all([
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM users WHERE role = 'rider' AND active = true`),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM users WHERE role = 'customer' AND active = true`),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM users WHERE role = 'customer' AND active = true AND assigned_rider_id IS NULL`
    ),
    query<{ status: string; count: string }>(
      `SELECT status, COUNT(*) AS count FROM deliveries WHERE delivery_date = $1 GROUP BY status`,
      [today]
    ),
    query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM payment_transactions
       WHERE status = 'paid' AND (paid_at AT TIME ZONE 'Asia/Kolkata')::date = $1`,
      [today]
    ),
    query<{ total: string }>(`SELECT COALESCE(SUM(balance), 0) AS total FROM wallets`),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM one_time_orders WHERE delivery_date = $1 AND status = 'paid'`,
      [tomorrow]
    ),
  ]);

  const delivMap: Record<string, number> = { delivered: 0, pending: 0, not_delivered: 0 };
  for (const r of todayDelivRes.rows) {
    delivMap[r.status] = Number(r.count);
  }

  return {
    riders: Number(ridersRes.rows[0].count),
    customers: Number(customersRes.rows[0].count),
    unassignedCustomers: Number(unassignedRes.rows[0].count),
    tomorrowOneTimeOrders: Number(tomorrowOrdersRes.rows[0].count),
    todayDelivered: delivMap.delivered,
    todayPending: delivMap.pending,
    todayNotDelivered: delivMap.not_delivered,
    paymentsToday: Number(paymentsRes.rows[0].total),
    totalWalletBalance: Number(walletRes.rows[0].total),
  };
}

export async function getTomorrowDemand() {
  const today = getISTDateString();
  const tomorrow = addDaysIST(today, 1);
  const cutoff = await getSetting('order_cutoff_ist', '20:00');
  const locked = isAfterCutoffIST(cutoff);

  const subsRes = await query<{
    subscription_id: string;
    customer_id: string;
    customer_name: string;
    address: string | null;
    rider_id: string | null;
    rider_name: string | null;
    product_id: string;
    product_name: string;
    unit: string;
    quantity: number;
    frequency: Frequency;
    start_date: string;
    status: string;
    pause_start: string | null;
    pause_end: string | null;
  }>(
    `SELECT s.id AS subscription_id, s.customer_id, c.name AS customer_name, c.address,
            c.assigned_rider_id AS rider_id, r.name AS rider_name,
            s.product_id, p.name AS product_name, p.unit, s.quantity, s.frequency,
            s.start_date::text, s.status, s.pause_start::text, s.pause_end::text
     FROM subscriptions s
     JOIN users c ON c.id = s.customer_id
     LEFT JOIN users r ON r.id = c.assigned_rider_id
     JOIN products p ON p.id = s.product_id
     WHERE s.status IN ('active', 'paused')
       AND s.start_date <= $1 AND s.end_date >= $1`,
    [tomorrow]
  );

  const skipsRes = await query<{ subscription_id: string }>(
    `SELECT subscription_id FROM subscription_skips WHERE skip_date = $1`,
    [tomorrow]
  );
  const skippedIds = new Set(skipsRes.rows.map((r) => r.subscription_id));

  const productMap = new Map<string, { productId: string; name: string; unit: string; totalQty: number }>();
  const riderMap = new Map<string, { riderId: string; riderName: string; stopCount: number; totalUnits: number }>();
  const stops: unknown[] = [];

  for (const s of subsRes.rows) {
    if (skippedIds.has(s.subscription_id)) continue;
    if (!isScheduledDeliveryDate(s.start_date, tomorrow, s.frequency)) continue;
    if (s.status === 'paused' && s.pause_start && s.pause_end) {
      if (tomorrow >= s.pause_start && tomorrow <= s.pause_end) continue;
    }

    const pEntry = productMap.get(s.product_id) ?? {
      productId: s.product_id,
      name: s.product_name,
      unit: s.unit,
      totalQty: 0,
    };
    pEntry.totalQty += s.quantity;
    productMap.set(s.product_id, pEntry);

    const rKey = s.rider_id ?? 'unassigned';
    const rEntry = riderMap.get(rKey) ?? {
      riderId: rKey,
      riderName: s.rider_name ?? 'Unassigned',
      stopCount: 0,
      totalUnits: 0,
    };
    rEntry.stopCount += 1;
    rEntry.totalUnits += s.quantity;
    riderMap.set(rKey, rEntry);

    stops.push({
      type: 'subscription',
      customerId: s.customer_id,
      customerName: s.customer_name,
      address: s.address,
      riderId: s.rider_id,
      riderName: s.rider_name,
      productName: s.product_name,
      unit: s.unit,
      quantity: s.quantity,
    });
  }

  return {
    tomorrowDate: tomorrow,
    cutoff,
    locked,
    productSummary: Array.from(productMap.values()),
    riderLoad: Array.from(riderMap.values()),
    stops,
  };
}

export async function listCustomers(page = 1, limit = 20, search?: string) {
  const offset = (page - 1) * limit;
  const params: unknown[] = [];
  let where = `WHERE u.role = 'customer'`;
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (u.name ILIKE $${params.length} OR u.phone ILIKE $${params.length})`;
  }

  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT u.id, u.name, u.phone, u.address, u.lat, u.lng, u.assigned_rider_id,
              u.route_order, u.assignment_locked, u.active, u.created_at,
              COALESCE(w.balance, 0) AS wallet_balance,
              r.name AS rider_name
       FROM users u
       LEFT JOIN wallets w ON w.customer_id = u.id
       LEFT JOIN users r ON r.id = u.assigned_rider_id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM users u ${where}`, params),
  ]);

  return {
    items: rowsRes.rows,
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getCustomerDetails(customerId: string) {
  const userRes = await query(
    `SELECT u.id, u.name, u.phone, u.address, u.lat, u.lng, u.assigned_rider_id,
            u.route_order, u.assignment_locked, u.active, u.created_at,
            COALESCE(w.balance, 0) AS wallet_balance, COALESCE(w.reserved, 0) AS wallet_reserved
     FROM users u
     LEFT JOIN wallets w ON w.customer_id = u.id
     WHERE u.id = $1 AND u.role = 'customer'`,
    [customerId]
  );
  if (userRes.rows.length === 0) {
    throw new AppError('Customer not found', 404);
  }

  const [subsRes, ordersRes] = await Promise.all([
    query(`SELECT * FROM subscriptions WHERE customer_id = $1 ORDER BY created_at DESC`, [customerId]),
    query(`SELECT * FROM one_time_orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 20`, [customerId]),
  ]);

  return {
    customer: userRes.rows[0],
    subscriptions: subsRes.rows,
    orders: ordersRes.rows,
  };
}

export async function updateCustomerLocation(
  customerId: string,
  address: string,
  lat: number,
  lng: number
) {
  const res = await query(
    `UPDATE users SET address = $1, lat = $2, lng = $3
     WHERE id = $4 AND role = 'customer' RETURNING id, name, address, lat, lng`,
    [address, lat, lng, customerId]
  );
  if (res.rows.length === 0) throw new AppError('Customer not found', 404);
  return res.rows[0];
}

export async function assignRiderToCustomer(
  customerId: string,
  riderId: string | null,
  lockAssignment?: boolean
) {
  if (riderId) {
    const riderRes = await query(`SELECT id FROM users WHERE id = $1 AND role = 'rider'`, [riderId]);
    if (riderRes.rows.length === 0) throw new AppError('Rider not found', 404);
  }

  const res = await query(
    `UPDATE users
     SET assigned_rider_id = $1,
         assignment_locked = COALESCE($2, assignment_locked)
     WHERE id = $3 AND role = 'customer'
     RETURNING id, name, assigned_rider_id, assignment_locked`,
    [riderId, lockAssignment ?? null, customerId]
  );
  if (res.rows.length === 0) throw new AppError('Customer not found', 404);
  return res.rows[0];
}

export async function listRiders() {
  const res = await query(
    `SELECT r.id, r.name, r.phone, r.address, r.lat, r.lng, r.active, r.created_at,
            COUNT(c.id)::int AS assigned_customers
     FROM users r
     LEFT JOIN users c ON c.assigned_rider_id = r.id AND c.role = 'customer'
     WHERE r.role = 'rider'
     GROUP BY r.id
     ORDER BY r.name ASC`
  );
  return res.rows;
}

export async function getRiderDetails(riderId: string) {
  const riderRes = await query(
    `SELECT id, name, phone, address, lat, lng, active, created_at
     FROM users WHERE id = $1 AND role = 'rider'`,
    [riderId]
  );
  if (riderRes.rows.length === 0) throw new AppError('Rider not found', 404);

  const customersRes = await query(
    `SELECT id, name, phone, address, lat, lng, route_order
     FROM users
     WHERE assigned_rider_id = $1 AND role = 'customer'
     ORDER BY route_order ASC, name ASC`,
    [riderId]
  );

  return {
    rider: riderRes.rows[0],
    customers: customersRes.rows,
  };
}

export async function addRider(input: {
  name: string;
  phone: string;
  address?: string;
  lat?: number;
  lng?: number;
}) {
  const existing = await query(`SELECT id FROM users WHERE phone = $1 AND role = 'rider'`, [input.phone]);
  if (existing.rows.length > 0) throw new AppError('Rider with this phone already exists', 409);

  const res = await query(
    `INSERT INTO users (role, name, phone, address, lat, lng)
     VALUES ('rider', $1, $2, $3, $4, $5)
     RETURNING id, role, name, phone, address, lat, lng, active, created_at`,
    [input.name, input.phone, input.address ?? null, input.lat ?? null, input.lng ?? null]
  );
  return res.rows[0];
}

export async function updateRiderRouteOrder(riderId: string, customerIds: string[]) {
  await withTransaction(async (client) => {
    for (let i = 0; i < customerIds.length; i++) {
      await client.query(
        `UPDATE users SET route_order = $1 WHERE id = $2 AND assigned_rider_id = $3`,
        [i + 1, customerIds[i], riderId]
      );
    }
  });
  return { riderId, updatedCount: customerIds.length };
}

export async function listOffersAdmin() {
  const res = await query<OfferRow & { usedCount: number; totalDiscountPaise: number }>(
    `SELECT o.*,
            COUNT(u.id)::int AS "usedCount",
            COALESCE(SUM(u.discount_amount), 0)::int AS "totalDiscountPaise"
     FROM offers o
     LEFT JOIN offer_usages u ON u.offer_id = o.id
     GROUP BY o.id
     ORDER BY o.created_at DESC`
  );
  return res.rows.map(toAdminOfferDto);
}

export async function getOfferAdmin(id: string) {
  const res = await query<OfferRow & { usedCount: number; totalDiscountPaise: number }>(
    `SELECT o.*,
            COUNT(u.id)::int AS "usedCount",
            COALESCE(SUM(u.discount_amount), 0)::int AS "totalDiscountPaise"
     FROM offers o
     LEFT JOIN offer_usages u ON u.offer_id = o.id
     WHERE o.id = $1
     GROUP BY o.id`,
    [id]
  );
  if (res.rows.length === 0) throw new AppError('Offer not found', 404);
  return toAdminOfferDto(res.rows[0]);
}

export async function createOffer(input: Record<string, unknown>) {
  const code = ((input.code as string) || `OFFER_${Date.now()}`).toUpperCase();
  const res = await query<OfferRow>(
    `INSERT INTO offers (code, title, description, type, discount_type, value, min_amount_paise, max_discount_paise, trial_days, trial_price_paise, free_days, plan_days, eligibility, per_customer_limit, total_limit, active, starts_at, ends_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
     RETURNING *`,
    [
      code,
      input.title,
      input.description,
      input.type,
      input.discountType ?? input.discount_type ?? 'flat',
      input.value,
      input.minAmountPaise ?? input.min_amount ?? 0,
      input.maxDiscountPaise ?? input.max_discount ?? null,
      input.trialDays ?? input.trial_days ?? null,
      input.trialPricePaise ?? input.trial_price ?? null,
      input.freeDays ?? input.free_days ?? null,
      input.planDays ?? input.plan_days ?? null,
      input.eligibility ?? 'all',
      input.perCustomerLimit ?? input.per_customer_limit ?? 1,
      input.totalLimit ?? input.total_limit ?? null,
      input.active ?? true,
      input.startsAt ?? input.valid_from ?? null,
      input.endsAt ?? input.valid_until ?? null,
    ]
  );
  return toAdminOfferDto({ ...res.rows[0], usedCount: 0, totalDiscountPaise: 0 });
}

export async function updateOffer(id: string, input: Record<string, unknown>) {
  const map: Record<string, unknown> = {
    code: typeof input.code === 'string' ? input.code.toUpperCase() : undefined,
    title: input.title,
    description: input.description,
    type: input.type,
    discount_type: input.discountType ?? input.discount_type,
    value: input.value,
    min_amount_paise: input.minAmountPaise ?? input.min_amount,
    max_discount_paise: input.maxDiscountPaise ?? input.max_discount,
    trial_days: input.trialDays ?? input.trial_days,
    trial_price_paise: input.trialPricePaise ?? input.trial_price,
    free_days: input.freeDays ?? input.free_days,
    plan_days: input.planDays ?? input.plan_days,
    eligibility: input.eligibility,
    per_customer_limit: input.perCustomerLimit ?? input.per_customer_limit,
    total_limit: input.totalLimit ?? input.total_limit,
    active: input.active,
    starts_at: input.startsAt ?? input.valid_from,
    ends_at: input.endsAt ?? input.valid_until,
  };
  const entries = Object.entries(map).filter(([, v]) => v !== undefined);
  if (entries.length === 0) throw new AppError('No fields to update', 400);

  const sets = entries.map(([k], idx) => `${k} = $${idx + 2}`);
  const params = [id, ...entries.map(([, v]) => v)];

  const res = await query<OfferRow>(`UPDATE offers SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
  if (res.rows.length === 0) throw new AppError('Offer not found', 404);
  return getOfferAdmin(id);
}

export async function listPayments(page = 1, limit = 20, search?: string, status?: string) {
  const offset = (page - 1) * limit;
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) {
    params.push(status);
    conditions.push(`pt.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(u.name ILIKE $${params.length} OR u.phone ILIKE $${params.length} OR pt.razorpay_order_id ILIKE $${params.length} OR pt.razorpay_payment_id ILIKE $${params.length})`
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT pt.*, u.name AS customer_name, u.phone AS customer_phone
       FROM payment_transactions pt
       JOIN users u ON u.id = pt.customer_id
       ${where}
       ORDER BY pt.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM payment_transactions pt JOIN users u ON u.id = pt.customer_id ${where}`,
      params
    ),
  ]);

  return {
    items: rowsRes.rows,
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}
