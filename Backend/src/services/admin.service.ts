import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { addDaysIST, getISTDateString, isAfterCutoffIST } from '../utils/istTime';
import { getSetting } from '../repositories/settings.repo';
import { isScheduledDeliveryDate, Frequency } from './subscription.service';
import { OfferRow, toAdminOfferDto } from './offer.service';
import { applyWalletEntry } from './wallet.service';
import { UserRow, toUserDto } from '../repositories/user.repo';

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

  const todayRoutesRes = await query<{
    rider_id: string;
    rider_name: string;
    delivered: string;
    pending: string;
    not_delivered: string;
    last_updated: string | null;
  }>(
    `SELECT u.id AS rider_id, u.name AS rider_name,
            COUNT(*) FILTER (WHERE d.status = 'delivered') AS delivered,
            COUNT(*) FILTER (WHERE d.status = 'pending') AS pending,
            COUNT(*) FILTER (WHERE d.status = 'not_delivered') AS not_delivered,
            MAX(d.created_at)::text AS last_updated
     FROM users u
     LEFT JOIN deliveries d ON d.rider_id = u.id AND d.delivery_date = $1
     WHERE u.role = 'rider' AND u.active = true
     GROUP BY u.id, u.name
     ORDER BY u.name ASC`,
    [today]
  );

  const bottleRes = await query<{
    pending_count: string;
    total_to_collect: string;
    picked_up_count: string;
    total_picked_up: string;
    total_picked_up_today: string;
  }>(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'pending') AS pending_count,
       COALESCE(SUM(bottle_count) FILTER (WHERE status = 'pending'), 0) AS total_to_collect,
       COUNT(*) FILTER (WHERE status = 'picked_up') AS picked_up_count,
       COALESCE(SUM(bottle_count) FILTER (WHERE status = 'picked_up'), 0) AS total_picked_up,
       COALESCE(SUM(bottle_count) FILTER (WHERE status = 'picked_up' AND (picked_up_at AT TIME ZONE 'Asia/Kolkata')::date = $1), 0) AS total_picked_up_today
     FROM bottle_returns`,
    [today]
  );

  return {
    totalRiders: Number(ridersRes.rows[0].count),
    totalCustomers: Number(customersRes.rows[0].count),
    tomorrowOrders: Number(tomorrowOrdersRes.rows[0].count),
    todayDelivered: delivMap.delivered,
    todayPending: delivMap.pending,
    todayNotDelivered: delivMap.not_delivered,
    paymentsTodayPaise: Number(paymentsRes.rows[0].total),
    totalWalletBalancePaise: Number(walletRes.rows[0].total),
    unassignedCustomers: Number(unassignedRes.rows[0].count),
    pendingBottleReturnsCount: Number(bottleRes.rows[0].pending_count),
    totalBottlesToCollect: Number(bottleRes.rows[0].total_to_collect),
    pickedUpBottleReturnsCount: Number(bottleRes.rows[0].picked_up_count),
    totalBottlesPickedUp: Number(bottleRes.rows[0].total_picked_up),
    totalBottlesPickedUpToday: Number(bottleRes.rows[0].total_picked_up_today),
    todayRoutes: todayRoutesRes.rows.map((r) => ({
      riderId: r.rider_id,
      riderName: r.rider_name,
      delivered: Number(r.delivered),
      pending: Number(r.pending),
      notDelivered: Number(r.not_delivered),
      lastUpdated: r.last_updated,
    })),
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

  const productMap = new Map<string, { productId: string; productName: string; unit: string; totalQty: number }>();
  const riderMap = new Map<string, { riderId: string; riderName: string; items: Map<string, { productName: string; unit: string; qty: number }> }>();
  const details: Array<{
    customerId: string;
    customerName: string;
    address: string;
    riderName: string;
    productName: string;
    unit: string;
    qty: number;
    plan: string;
    source: 'subscription' | 'one_time';
    instructions: string | null;
  }> = [];

  for (const s of subsRes.rows) {
    if (skippedIds.has(s.subscription_id)) continue;
    if (!isScheduledDeliveryDate(s.start_date, tomorrow, s.frequency)) continue;
    if (s.status === 'paused' && s.pause_start && s.pause_end) {
      if (tomorrow >= s.pause_start && tomorrow <= s.pause_end) continue;
    }

    const pEntry = productMap.get(s.product_id) ?? {
      productId: s.product_id,
      productName: s.product_name,
      unit: s.unit,
      totalQty: 0,
    };
    pEntry.totalQty += s.quantity;
    productMap.set(s.product_id, pEntry);

    const rKey = s.rider_id ?? 'unassigned';
    const rName = s.rider_name ?? 'Unassigned';
    const rEntry = riderMap.get(rKey) ?? {
      riderId: rKey,
      riderName: rName,
      items: new Map(),
    };
    const itemKey = `${s.product_name}__${s.unit}`;
    const existingItem = rEntry.items.get(itemKey) ?? { productName: s.product_name, unit: s.unit, qty: 0 };
    existingItem.qty += s.quantity;
    rEntry.items.set(itemKey, existingItem);
    riderMap.set(rKey, rEntry);

    details.push({
      customerId: s.customer_id,
      customerName: s.customer_name,
      address: s.address ?? '',
      riderName: rName,
      productName: s.product_name,
      unit: s.unit,
      qty: s.quantity,
      plan: s.frequency,
      source: 'subscription',
      instructions: null,
    });
  }

  const summaryList = Array.from(productMap.values());
  const byRiderList = Array.from(riderMap.values()).map((r) => ({
    riderId: r.riderId,
    riderName: r.riderName,
    items: Array.from(r.items.values()),
  }));

  return {
    date: tomorrow,
    locked,
    cutoffTime: cutoff,
    totalUnits: summaryList.reduce((sum, p) => sum + p.totalQty, 0),
    totalOrders: details.length,
    summary: summaryList,
    products: summaryList.map((p) => ({
      productId: p.productId,
      productName: p.productName,
      unit: p.unit,
      totalCount: p.totalQty,
    })),
    byRider: byRiderList,
    riders: byRiderList.map((r) => ({
      riderId: r.riderId,
      riderName: r.riderName,
      totalItems: r.items.reduce((sum, i) => sum + i.qty, 0),
      products: r.items.map((i) => ({
        productName: i.productName,
        unit: i.unit,
        count: i.qty,
      })),
    })),
    details,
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
    query<{
      id: string;
      name: string;
      phone: string;
      address: string | null;
      assigned_rider_id: string | null;
      rider_name: string | null;
      active: boolean;
      created_at: Date;
      wallet_balance: number;
      wallet_reserved: number;
      streak_current: number;
      active_subs: string;
    }>(
      `SELECT u.id, u.name, u.phone, u.address, u.assigned_rider_id,
              u.active, u.created_at,
              COALESCE(w.balance, 0) AS wallet_balance,
              COALESCE(w.reserved, 0) AS wallet_reserved,
              r.name AS rider_name,
              COALESCE(cs.current_streak, 0) AS streak_current,
              (SELECT COUNT(*) FROM subscriptions s WHERE s.customer_id = u.id AND s.status = 'active') AS active_subs
       FROM users u
       LEFT JOIN wallets w ON w.customer_id = u.id
       LEFT JOIN users r ON r.id = u.assigned_rider_id
       LEFT JOIN customer_streaks cs ON cs.customer_id = u.id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM users u ${where}`, params),
  ]);

  return {
    items: rowsRes.rows.map((u) => {
      const balance = Number(u.wallet_balance);
      const reserved = Number(u.wallet_reserved);
      return {
        id: u.id,
        name: u.name,
        phone: u.phone,
        address: u.address ?? '',
        walletBalancePaise: balance,
        reservedPaise: reserved,
        availablePaise: balance - reserved,
        rider: u.assigned_rider_id ? { id: u.assigned_rider_id, name: u.rider_name ?? '' } : null,
        streakCurrent: Number(u.streak_current),
        subscriptionSummary: `${u.active_subs} active`,
        active: u.active,
        createdAt: new Date(u.created_at).toISOString(),
      };
    }),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getCustomerDetails(customerId: string) {
  const userRes = await query<{
    id: string;
    name: string;
    phone: string;
    address: string | null;
    lat: number | null;
    lng: number | null;
    assigned_rider_id: string | null;
    rider_name: string | null;
    route_order: number | null;
    assignment_locked: boolean;
    active: boolean;
    created_at: Date;
    wallet_balance: number;
    wallet_reserved: number;
    current_streak: number;
    longest_streak: number;
  }>(
    `SELECT u.id, u.name, u.phone, u.address, u.lat, u.lng, u.assigned_rider_id,
            r.name AS rider_name, u.route_order, u.assignment_locked, u.active, u.created_at,
            COALESCE(w.balance, 0) AS wallet_balance, COALESCE(w.reserved, 0) AS wallet_reserved,
            COALESCE(cs.current_streak, 0) AS current_streak, COALESCE(cs.longest_streak, 0) AS longest_streak
     FROM users u
     LEFT JOIN wallets w ON w.customer_id = u.id
     LEFT JOIN users r ON r.id = u.assigned_rider_id
     LEFT JOIN customer_streaks cs ON cs.customer_id = u.id
     WHERE u.id = $1 AND u.role = 'customer'`,
    [customerId]
  );
  if (userRes.rows.length === 0) {
    throw new AppError('Customer not found', 404);
  }
  const u = userRes.rows[0];
  const balance = Number(u.wallet_balance);
  const reserved = Number(u.wallet_reserved);

  const [subsRes, ordersRes] = await Promise.all([
    query(`SELECT * FROM subscriptions WHERE customer_id = $1 ORDER BY created_at DESC`, [customerId]),
    query(`SELECT * FROM one_time_orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 20`, [customerId]),
  ]);

  return {
    customer: {
      id: u.id,
      name: u.name,
      phone: u.phone,
      address: u.address ?? '',
      lat: u.lat,
      lng: u.lng,
      walletBalancePaise: balance,
      reservedPaise: reserved,
      availablePaise: balance - reserved,
      streak: { current: Number(u.current_streak), longest: Number(u.longest_streak) },
      rider: u.assigned_rider_id ? { id: u.assigned_rider_id, name: u.rider_name ?? '' } : null,
      routeOrder: u.route_order,
      assignmentLocked: u.assignment_locked,
      active: u.active,
      createdAt: new Date(u.created_at).toISOString(),
    },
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
  const res = await query<UserRow>(
    `UPDATE users SET address = $1, lat = $2, lng = $3, location_confirmed = true
     WHERE id = $4 AND role = 'customer' RETURNING *`,
    [address, lat, lng, customerId]
  );
  if (res.rows.length === 0) throw new AppError('Customer not found', 404);
  return toUserDto(res.rows[0]);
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

export async function listRiders(page = 1, limit = 20, search?: string) {
  const today = getISTDateString();
  const offset = (page - 1) * limit;
  const params: unknown[] = [today];
  let where = `WHERE r.role = 'rider'`;
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (r.name ILIKE $${params.length} OR r.phone ILIKE $${params.length})`;
  }

  const [res, countRes] = await Promise.all([
    query<{
      id: string;
      name: string;
      phone: string;
      address: string | null;
      lat: number | null;
      lng: number | null;
      active: boolean;
      created_at: Date;
      customer_count: string;
      delivered_count: string;
      not_delivered_count: string;
      pending_today: string;
    }>(
      `SELECT r.id, r.name, r.phone, r.address, r.lat, r.lng, r.active, r.created_at,
              (SELECT COUNT(*) FROM users c WHERE c.assigned_rider_id = r.id AND c.role = 'customer') AS customer_count,
              (SELECT COUNT(*) FROM deliveries d WHERE d.rider_id = r.id AND d.delivery_date = $1 AND d.status = 'delivered') AS delivered_count,
              (SELECT COUNT(*) FROM deliveries d WHERE d.rider_id = r.id AND d.delivery_date = $1 AND d.status = 'not_delivered') AS not_delivered_count,
              (SELECT COUNT(*) FROM deliveries d WHERE d.rider_id = r.id AND d.delivery_date = $1 AND d.status = 'pending') AS pending_today
       FROM users r
       ${where}
       ORDER BY r.name ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM users r ${where}`, params.slice(1)),
  ]);

  return {
    items: res.rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      address: r.address,
      lat: r.lat,
      lng: r.lng,
      active: r.active,
      deliveredCount: Number(r.delivered_count),
      notDeliveredCount: Number(r.not_delivered_count),
      pendingToday: Number(r.pending_today),
      customerCount: Number(r.customer_count),
      activeSince: new Date(r.created_at).toISOString(),
    })),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getRiderDetails(riderId: string) {
  const today = getISTDateString();
  const riderRes = await query<{
    id: string;
    name: string;
    phone: string;
    address: string | null;
    lat: number | null;
    lng: number | null;
    active: boolean;
    created_at: string;
    delivered_count: string;
    not_delivered_count: string;
    pending_today: string;
  }>(
    `SELECT r.id, r.name, r.phone, r.address, r.lat, r.lng, r.active, r.created_at::text,
            (SELECT COUNT(*) FROM deliveries d WHERE d.rider_id = r.id AND d.delivery_date = $2 AND d.status = 'delivered') AS delivered_count,
            (SELECT COUNT(*) FROM deliveries d WHERE d.rider_id = r.id AND d.delivery_date = $2 AND d.status = 'not_delivered') AS not_delivered_count,
            (SELECT COUNT(*) FROM deliveries d WHERE d.rider_id = r.id AND d.delivery_date = $2 AND d.status = 'pending') AS pending_today
     FROM users r WHERE r.id = $1 AND r.role = 'rider'`,
    [riderId, today]
  );
  if (riderRes.rows.length === 0) throw new AppError('Rider not found', 404);
  const r = riderRes.rows[0];

  const customersRes = await query<{
    id: string;
    name: string;
    phone: string;
    address: string | null;
    lat: number | null;
    lng: number | null;
    route_order: number | null;
  }>(
    `SELECT id, name, phone, address, lat, lng, route_order
     FROM users
     WHERE assigned_rider_id = $1 AND role = 'customer'
     ORDER BY route_order ASC, name ASC`,
    [riderId]
  );

  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    address: r.address,
    lat: r.lat,
    lng: r.lng,
    active: r.active,
    deliveredCount: Number(r.delivered_count),
    notDeliveredCount: Number(r.not_delivered_count),
    pendingToday: Number(r.pending_today),
    customerCount: customersRes.rows.length,
    activeSince: new Date(r.created_at).toISOString(),
    customers: customersRes.rows.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      address: c.address,
      lat: c.lat,
      lng: c.lng,
      routeOrder: c.route_order,
    })),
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
    query<{
      id: string;
      customer_id: string;
      razorpay_order_id: string;
      razorpay_payment_id: string | null;
      amount: number;
      status: string;
      purpose: string;
      metadata: { failureReason?: string } | null;
      created_at: Date;
      paid_at: Date | null;
      customer_name: string;
      customer_phone: string | null;
    }>(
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
    items: rowsRes.rows.map((pt) => {
      const amountPaise = Number(pt.amount);
      return {
        id: pt.id,
        orderId: pt.razorpay_order_id,
        customerId: pt.customer_id,
        customerName: pt.customer_name,
        customerPhone: pt.customer_phone ?? null,
        razorpayOrderId: pt.razorpay_order_id,
        razorpayPaymentId: pt.razorpay_payment_id ?? null,
        amountPaise,
        amount: Math.round(amountPaise / 100),
        currency: 'INR',
        status: pt.status,
        purpose: pt.purpose,
        failureReason: pt.metadata?.failureReason ?? null,
        createdAt: new Date(pt.created_at).toISOString(),
        updatedAt: new Date(pt.paid_at ?? pt.created_at).toISOString(),
      };
    }),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getCustomerLedgerAdmin(customerId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const [rowsRes, countRes] = await Promise.all([
    query<{
      id: string;
      type: string;
      source: string;
      reason: string | null;
      amount: number;
      balance_after: number;
      admin_name: string | null;
      created_at: string;
    }>(
      `SELECT wl.id, wl.type, wl.source, wl.reason, wl.amount, wl.balance_after,
              NULL::text AS admin_name, wl.created_at::text
       FROM wallet_ledger wl
       WHERE wl.customer_id = $1
       ORDER BY wl.created_at DESC
       LIMIT $2 OFFSET $3`,
      [customerId, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM wallet_ledger WHERE customer_id = $1`, [customerId]),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      type: r.type,
      source: r.source,
      reason: r.reason,
      amountPaise: Number(r.amount),
      balanceAfterPaise: Number(r.balance_after),
      adminName: r.admin_name,
      createdAt: new Date(r.created_at).toISOString(),
    })),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getCustomerPaymentsAdmin(customerId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const [rowsRes, countRes] = await Promise.all([
    query<{
      id: string;
      purpose: string;
      method: string | null;
      razorpay_payment_id: string | null;
      status: string;
      amount: number;
      created_at: string;
    }>(
      `SELECT id, purpose, 'razorpay'::text AS method, razorpay_payment_id, status, amount, created_at::text
       FROM payment_transactions
       WHERE customer_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [customerId, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM payment_transactions WHERE customer_id = $1`, [customerId]),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      purpose: r.purpose,
      method: r.method,
      razorpayPaymentId: r.razorpay_payment_id,
      status: r.status,
      amountPaise: Number(r.amount),
      createdAt: new Date(r.created_at).toISOString(),
    })),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function listSubscriptionsAdmin(
  page = 1,
  limit = 20,
  search?: string,
  status?: string,
  frequency?: string
) {
  const offset = (page - 1) * limit;
  const params: unknown[] = [];
  const conditions: string[] = [];

  if (status && status.toLowerCase() !== 'all') {
    params.push(status);
    conditions.push(`LOWER(s.status) = LOWER($${params.length})`);
  }
  if (frequency) {
    params.push(frequency);
    conditions.push(`s.frequency = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(u.name ILIKE $${params.length} OR u.phone ILIKE $${params.length} OR p.name ILIKE $${params.length})`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rowsRes, countRes, summaryRes] = await Promise.all([
    query<{
      id: string;
      customer_id: string;
      customer_name: string;
      customer_phone: string | null;
      customer_email: string | null;
      customer_address: string | null;
      wallet_balance: number;
      product_id: string;
      product_name: string;
      unit: string;
      quantity: number;
      frequency: string;
      plan_days: number;
      unit_price: number;
      status: string;
      start_date: string;
      end_date: string;
      created_at: Date;
    }>(
      `SELECT s.id, s.customer_id, u.name AS customer_name, u.phone AS customer_phone,
              u.email AS customer_email, u.address AS customer_address,
              COALESCE(w.balance, 0) AS wallet_balance,
              s.product_id, p.name AS product_name, p.unit, s.quantity, s.frequency,
              s.plan_days, s.unit_price, s.status,
              s.start_date::text, s.end_date::text, s.created_at
       FROM subscriptions s
       JOIN users u ON u.id = s.customer_id
       LEFT JOIN wallets w ON w.customer_id = u.id
       JOIN products p ON p.id = s.product_id
       ${where}
       ORDER BY s.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM subscriptions s JOIN users u ON u.id = s.customer_id JOIN products p ON p.id = s.product_id ${where}`,
      params
    ),
    query<{
      active_count: string;
      paused_count: string;
      cancelled_count: string;
      total_daily_units: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'active') AS active_count,
         COUNT(*) FILTER (WHERE status = 'paused') AS paused_count,
         COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled_count,
         COALESCE(SUM(quantity) FILTER (WHERE status = 'active'), 0) AS total_daily_units
       FROM subscriptions`
    ),
  ]);

  const items = rowsRes.rows.map((r) => {
    const unitPricePaise = Number(r.unit_price);
    const dailyEstimatedPaise =
      r.frequency === 'alternate'
        ? Math.round((unitPricePaise * r.quantity) / 2)
        : unitPricePaise * r.quantity;
    return {
      id: r.id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      productId: r.product_id,
      productName: r.product_name,
      unit: r.unit,
      qty: r.quantity,
      frequency: r.frequency,
      planDays: r.plan_days,
      pricePerDeliveryPaise: unitPricePaise,
      dailyEstimatedPaise,
      status: r.status,
      startDate: r.start_date,
      endDate: r.end_date,
      createdAt: new Date(r.created_at).toISOString(),
      customer: {
        id: r.customer_id,
        name: r.customer_name,
        phone: r.customer_phone ?? '',
        email: r.customer_email ?? null,
        address: r.customer_address ?? '',
        walletBalancePaise: Number(r.wallet_balance),
      },
      items: [
        {
          productId: r.product_id,
          productName: r.product_name,
          unit: r.unit,
          quantity: r.quantity,
          unitPricePaise,
        },
      ],
    };
  });

  const sumRow = summaryRes.rows[0];
  return {
    summary: {
      activeCount: Number(sumRow.active_count),
      pausedCount: Number(sumRow.paused_count),
      cancelledCount: Number(sumRow.cancelled_count),
      totalDailyUnits: Number(sumRow.total_daily_units),
    },
    items,
    subscriptions: items,
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getSubscriptionByIdAdmin(id: string) {
  const res = await query<{
    id: string;
    customer_id: string;
    customer_name: string;
    product_id: string;
    product_name: string;
    unit: string;
    quantity: number;
    frequency: string;
    plan_days: number;
    unit_price: number;
    status: string;
    start_date: string;
    end_date: string;
    pause_start: string | null;
    pause_end: string | null;
    wallet_balance: number;
  }>(
    `SELECT s.id, s.customer_id, u.name AS customer_name, s.product_id,
            p.name AS product_name, p.unit, s.quantity, s.frequency,
            s.plan_days, s.unit_price, s.status,
            s.start_date::text, s.end_date::text,
            s.pause_start::text, s.pause_end::text,
            COALESCE(w.balance, 0) AS wallet_balance
     FROM subscriptions s
     JOIN users u ON u.id = s.customer_id
     JOIN products p ON p.id = s.product_id
     LEFT JOIN wallets w ON w.customer_id = s.customer_id
     WHERE s.id = $1`,
    [id]
  );

  if (res.rows.length === 0) {
    throw new AppError('Subscription not found', 404, 'NOT_FOUND');
  }
  const r = res.rows[0];
  const skipsRes = await query<{ skip_date: string }>(
    `SELECT skip_date::text FROM subscription_skips WHERE subscription_id = $1 ORDER BY skip_date ASC`,
    [id]
  );
  const perDeliveryPaise = Number(r.unit_price) * r.quantity;
  const perDayPaise = r.frequency === 'alternate' ? Math.round(perDeliveryPaise / 2) : perDeliveryPaise;
  const monthlyCostPaise = perDayPaise * 30;
  const walletDaysOfCover = perDayPaise > 0 ? Math.floor(Number(r.wallet_balance) / perDayPaise) : 0;

  return {
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    items: [{ productId: r.product_id, productName: r.product_name, unit: r.unit, qty: r.quantity }],
    schedule: { frequency: r.frequency, planDays: r.plan_days, startDate: r.start_date, endDate: r.end_date },
    pauseRange: r.pause_start && r.pause_end ? { start: r.pause_start, end: r.pause_end } : null,
    skippedDates: skipsRes.rows.map((s) => s.skip_date),
    nextDeliveryDate: addDaysIST(getISTDateString(), 1),
    perDeliveryPaise,
    perDayPaise,
    monthlyCostPaise,
    walletDaysOfCover,
    status: r.status,
  };
}

function toComplaintDto(row: {
  id: string;
  user_id: string;
  user_name: string;
  user_phone: string | null;
  role: string;
  type: string;
  text: string;
  image_url: string | null;
  status: string;
  admin_message: string | null;
  refund_amount_paise: number | null;
  created_at: string;
  resolved_at: string | null;
}) {
  return {
    id: row.id,
    role: row.role,
    raisedBy: {
      id: row.user_id,
      name: row.user_name,
      phone: row.user_phone ?? '',
    },
    type: row.type,
    text: row.text,
    imageUrl: row.image_url,
    status: row.status,
    adminMessage: row.admin_message,
    refundAmountPaise: row.refund_amount_paise,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  };
}

export async function listComplaints(role?: string, status?: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const params: unknown[] = [];
  const conditions: string[] = [];

  if (role) {
    params.push(role);
    conditions.push(`c.role = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`c.status = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rowsRes, countRes] = await Promise.all([
    query<{
      id: string;
      user_id: string;
      user_name: string;
      user_phone: string | null;
      role: string;
      type: string;
      text: string;
      image_url: string | null;
      status: string;
      admin_message: string | null;
      refund_amount_paise: number | null;
      created_at: string;
      resolved_at: string | null;
    }>(
      `SELECT c.id, c.user_id, u.name AS user_name, u.phone AS user_phone,
              c.role, c.type, c.text, c.image_url, c.status, c.admin_message,
              c.refund_amount_paise, c.created_at::text, c.resolved_at::text
       FROM complaints c
       JOIN users u ON u.id = c.user_id
       ${where}
       ORDER BY c.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM complaints c ${where}`, params),
  ]);

  return {
    items: rowsRes.rows.map(toComplaintDto),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

export async function getComplaintById(id: string) {
  const res = await query<{
    id: string;
    user_id: string;
    user_name: string;
    user_phone: string | null;
    role: string;
    type: string;
    text: string;
    image_url: string | null;
    status: string;
    admin_message: string | null;
    refund_amount_paise: number | null;
    created_at: string;
    resolved_at: string | null;
  }>(
    `SELECT c.id, c.user_id, u.name AS user_name, u.phone AS user_phone,
            c.role, c.type, c.text, c.image_url, c.status, c.admin_message,
            c.refund_amount_paise, c.created_at::text, c.resolved_at::text
     FROM complaints c
     JOIN users u ON u.id = c.user_id
     WHERE c.id = $1`,
    [id]
  );

  if (res.rows.length === 0) {
    throw new AppError('Complaint not found', 404, 'NOT_FOUND');
  }
  return toComplaintDto(res.rows[0]);
}

export async function resolveComplaint(
  id: string,
  adminId: string,
  message: string,
  refundAmountPaise?: number
) {
  return withTransaction(async (client) => {
    const existing = await client.query<{
      id: string;
      user_id: string;
      role: string;
      status: string;
    }>(`SELECT id, user_id, role, status FROM complaints WHERE id = $1 FOR UPDATE`, [id]);

    if (existing.rows.length === 0) {
      throw new AppError('Complaint not found', 404, 'NOT_FOUND');
    }
    const c = existing.rows[0];
    if (c.status === 'resolved') {
      throw new AppError('Complaint already resolved', 409, 'ALREADY_RESOLVED');
    }

    if (refundAmountPaise && refundAmountPaise > 0) {
      if (c.role !== 'customer') {
        throw new AppError('Refunds are only supported for customer complaints', 400, 'VALIDATION_ERROR');
      }
      await applyWalletEntry({
        customerId: c.user_id,
        type: 'credit',
        source: 'refund',
        amount: refundAmountPaise,
        reason: `Complaint refund: ${message}`,
        idempotencyKey: `refund:${id}`,
      });
    }

    await client.query(
      `UPDATE complaints
       SET status = 'resolved', admin_message = $1, refund_amount_paise = $2, resolved_at = now()
       WHERE id = $3`,
      [message, refundAmountPaise ?? null, id]
    );

    await client.query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1, $2, $3)`,
      [c.user_id, 'Complaint Resolved', message]
    );

    return getComplaintById(id);
  });
}

export async function listBottleReturnsAdmin(page = 1, limit = 20, status?: string) {
  const offset = (page - 1) * limit;
  const params: unknown[] = [];
  let where = '';
  if (status) {
    params.push(status);
    where = `WHERE br.status = $1`;
  }
  const [rowsRes, countRes] = await Promise.all([
    query<{
      id: string;
      customer_id: string;
      customer_name: string;
      customer_phone: string | null;
      bottle_count: number;
      status: string;
      notes: string | null;
      requested_at: Date;
      picked_up_at: Date | null;
    }>(
      `SELECT br.id, br.customer_id, u.name AS customer_name, u.phone AS customer_phone,
              br.bottle_count, br.status, br.notes, br.requested_at, br.picked_up_at
       FROM bottle_returns br
       JOIN users u ON u.id = br.customer_id
       ${where}
       ORDER BY br.requested_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM bottle_returns br ${where}`, params),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      bottleCount: r.bottle_count,
      status: r.status,
      notes: r.notes,
      requestedAt: new Date(r.requested_at).toISOString(),
      pickedUpAt: r.picked_up_at ? new Date(r.picked_up_at).toISOString() : null,
    })),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}

function normalizeAdminDeliveryStatus(rawStatus: string): 'delivered' | 'not_delivered' | 'pending' {
  if (rawStatus === 'delivered') return 'delivered';
  if (rawStatus === 'not_delivered' || rawStatus === 'skipped' || rawStatus === 'cancelled' || rawStatus === 'failed') {
    return 'not_delivered';
  }
  return 'pending';
}

function toPodDataUrl(photoBase64: string | null): string | null {
  if (!photoBase64) return null;
  if (photoBase64.startsWith('data:') || photoBase64.startsWith('http')) {
    return photoBase64;
  }
  return `data:image/jpeg;base64,${photoBase64}`;
}

export async function listAdminOrders(date?: string, status = 'all', search?: string) {
  const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : getISTDateString();

  const rowsRes = await query<{
    id: string;
    one_time_order_id: string | null;
    subscription_id: string | null;
    source_type: 'subscription' | 'one_time';
    delivery_date: string;
    status: string;
    quantity: number;
    route_order: number;
    not_delivered_reason: string | null;
    delivered_at: Date | null;
    created_at: Date;
    customer_id: string;
    customer_name: string;
    customer_phone: string | null;
    customer_address: string | null;
    rider_id: string | null;
    rider_name: string | null;
    rider_phone: string | null;
    product_id: string | null;
    product_name: string | null;
    product_unit: string | null;
    product_price: number | null;
    order_items: Array<{
      productId: string;
      name: string;
      unit: string;
      quantity: number;
      unitPrice?: number;
      unitPricePaise?: number;
    }> | null;
    order_total_amount: number | null;
    photo_base64: string | null;
  }>(
    `SELECT d.id, d.one_time_order_id, d.subscription_id, d.source_type,
            d.delivery_date::text, d.status, d.quantity, d.route_order,
            d.not_delivered_reason, d.delivered_at, d.created_at,
            c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
            r.id AS rider_id, r.name AS rider_name, r.phone AS rider_phone,
            p.id AS product_id, p.name AS product_name, p.unit AS product_unit, p.price AS product_price,
            o.items AS order_items, o.total_amount AS order_total_amount,
            dp.photo_base64
     FROM deliveries d
     JOIN users c ON c.id = d.customer_id
     LEFT JOIN users r ON r.id = d.rider_id
     LEFT JOIN products p ON p.id = d.product_id
     LEFT JOIN one_time_orders o ON o.id = d.one_time_order_id
     LEFT JOIN delivery_proofs dp ON dp.delivery_id = d.id
     WHERE d.delivery_date = $1
     ORDER BY d.route_order ASC, c.name ASC`,
    [targetDate]
  );

  const summary = { total: 0, delivered: 0, notDelivered: 0, pending: 0 };
  const productMap = new Map<
    string,
    { productId: string; productName: string; unit: string; totalQuantity: number; orderCount: number }
  >();

  const allOrders = rowsRes.rows.map((r, idx) => {
    const normStatus = normalizeAdminDeliveryStatus(r.status);
    summary.total += 1;
    if (normStatus === 'delivered') summary.delivered += 1;
    else if (normStatus === 'not_delivered') summary.notDelivered += 1;
    else summary.pending += 1;

    const items: Array<{
      productId: string;
      productName: string;
      unit: string;
      quantity: number;
      pricePaise: number;
    }> = [];

    if (r.source_type === 'subscription' && r.product_id && r.product_name) {
      items.push({
        productId: r.product_id,
        productName: r.product_name,
        unit: r.product_unit ?? '',
        quantity: r.quantity,
        pricePaise: Number(r.product_price ?? 0),
      });
    } else if (r.source_type === 'one_time' && Array.isArray(r.order_items)) {
      for (const it of r.order_items) {
        items.push({
          productId: it.productId,
          productName: it.name,
          unit: it.unit,
          quantity: it.quantity,
          pricePaise: Number(it.unitPricePaise ?? it.unitPrice ?? 0),
        });
      }
    }

    for (const it of items) {
      const entry = productMap.get(it.productId) ?? {
        productId: it.productId,
        productName: it.productName,
        unit: it.unit,
        totalQuantity: 0,
        orderCount: 0,
      };
      entry.totalQuantity += it.quantity;
      entry.orderCount += 1;
      productMap.set(it.productId, entry);
    }

    const totalAmountPaise =
      r.order_total_amount !== null
        ? Number(r.order_total_amount)
        : items.reduce((sum, it) => sum + it.pricePaise * it.quantity, 0);

    return {
      id: r.id,
      orderId: r.one_time_order_id ?? r.id,
      deliveryId: r.id,
      stopSequence: r.route_order > 0 ? r.route_order : idx + 1,
      deliveryDate: r.delivery_date,
      status: normStatus,
      rawStatus: r.status,
      isSubscription: r.source_type === 'subscription',
      subscriptionId: r.subscription_id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone ?? '',
      customerAddress: r.customer_address ?? '',
      riderId: r.rider_id,
      riderName: r.rider_name ?? 'Unassigned',
      riderPhone: r.rider_phone,
      items,
      totalAmountPaise,
      proofOfDeliveryUrl: toPodDataUrl(r.photo_base64),
      reason: r.not_delivered_reason,
      deliveredAt: r.delivered_at ? new Date(r.delivered_at).toISOString() : null,
      updatedAt: r.delivered_at ? new Date(r.delivered_at).toISOString() : new Date(r.created_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
    };
  });

  const q = search?.trim().toLowerCase();

  // Also include paid one-time orders for targetDate that do not yet have a delivery row
  const existingOrderIds = new Set(
    allOrders.map((o) => o.orderId).filter(Boolean)
  );
  const extraOrdersRes = await query<{
    id: string;
    delivery_date: string;
    status: string;
    items: Array<{
      productId: string;
      name: string;
      unit: string;
      quantity: number;
      unitPrice?: number;
      unitPricePaise?: number;
    }>;
    total_amount: number;
    created_at: Date;
    customer_id: string;
    customer_name: string;
    customer_phone: string | null;
    customer_address: string | null;
    rider_id: string | null;
    rider_name: string | null;
    rider_phone: string | null;
  }>(
    `SELECT o.id, o.delivery_date::text, o.status, o.items, o.total_amount, o.created_at,
            c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
            r.id AS rider_id, r.name AS rider_name, r.phone AS rider_phone
     FROM one_time_orders o
     JOIN users c ON c.id = o.customer_id
     LEFT JOIN users r ON r.id = c.assigned_rider_id
     WHERE o.delivery_date = $1 AND o.status IN ('paid', 'cancelled')`,
    [targetDate]
  );

  for (const o of extraOrdersRes.rows) {
    if (existingOrderIds.has(o.id)) continue;
    const normStatus = o.status === 'cancelled' ? 'not_delivered' : 'pending';
    summary.total += 1;
    if (normStatus === 'not_delivered') summary.notDelivered += 1;
    else summary.pending += 1;

    const items = (o.items ?? []).map((it) => ({
      productId: it.productId,
      productName: it.name,
      unit: it.unit,
      quantity: it.quantity,
      pricePaise: Number(it.unitPricePaise ?? it.unitPrice ?? 0),
    }));
    for (const it of items) {
      const entry = productMap.get(it.productId) ?? {
        productId: it.productId,
        productName: it.productName,
        unit: it.unit,
        totalQuantity: 0,
        orderCount: 0,
      };
      entry.totalQuantity += it.quantity;
      entry.orderCount += 1;
      productMap.set(it.productId, entry);
    }
    allOrders.push({
      id: o.id,
      orderId: o.id,
      deliveryId: o.id,
      stopSequence: allOrders.length + 1,
      deliveryDate: o.delivery_date,
      status: normStatus,
      rawStatus: o.status,
      isSubscription: false,
      subscriptionId: null,
      customerId: o.customer_id,
      customerName: o.customer_name,
      customerPhone: o.customer_phone ?? '',
      customerAddress: o.customer_address ?? '',
      riderId: o.rider_id,
      riderName: o.rider_name ?? 'Unassigned',
      riderPhone: o.rider_phone,
      items,
      totalAmountPaise: Number(o.total_amount),
      proofOfDeliveryUrl: null,
      reason: o.status === 'cancelled' ? 'Cancelled by customer' : null,
      deliveredAt: null,
      updatedAt: new Date(o.created_at).toISOString(),
      createdAt: new Date(o.created_at).toISOString(),
    });
  }

  const filtered = allOrders.filter((o) => {
    if (status && status !== 'all' && o.status !== status) return false;
    if (!q) return true;
    return (
      o.customerName.toLowerCase().includes(q) ||
      o.customerPhone.toLowerCase().includes(q) ||
      o.id.toLowerCase().includes(q) ||
      o.orderId.toLowerCase().includes(q) ||
      String(o.stopSequence).includes(q) ||
      o.items.some((it) => it.productName.toLowerCase().includes(q))
    );
  });

  return {
    date: targetDate,
    summary,
    productSummary: Array.from(productMap.values()),
    orders: filtered,
  };
}

export async function getAdminOrderById(id: string) {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    throw new AppError('Invalid order ID', 400, 'VALIDATION_ERROR');
  }

  const res = await query<{
    id: string;
    one_time_order_id: string | null;
    subscription_id: string | null;
    source_type: 'subscription' | 'one_time';
    delivery_date: string;
    status: string;
    quantity: number;
    route_order: number;
    not_delivered_reason: string | null;
    delivered_at: Date | null;
    created_at: Date;
    customer_id: string;
    customer_name: string;
    customer_phone: string | null;
    customer_email: string | null;
    customer_address: string | null;
    delivery_instructions: string | null;
    rider_id: string | null;
    rider_name: string | null;
    rider_phone: string | null;
    product_id: string | null;
    product_name: string | null;
    product_unit: string | null;
    product_price: number | null;
    order_items: Array<{
      productId: string;
      name: string;
      unit: string;
      quantity: number;
      unitPrice?: number;
      unitPricePaise?: number;
    }> | null;
    order_total_amount: number | null;
    photo_base64: string | null;
  }>(
    `SELECT d.id, d.one_time_order_id, d.subscription_id, d.source_type,
            d.delivery_date::text, d.status, d.quantity, d.route_order,
            d.not_delivered_reason, d.delivered_at, d.created_at,
            c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone,
            c.email AS customer_email, c.address AS customer_address, c.delivery_instructions,
            r.id AS rider_id, r.name AS rider_name, r.phone AS rider_phone,
            p.id AS product_id, p.name AS product_name, p.unit AS product_unit, p.price AS product_price,
            o.items AS order_items, o.total_amount AS order_total_amount,
            dp.photo_base64
     FROM deliveries d
     JOIN users c ON c.id = d.customer_id
     LEFT JOIN users r ON r.id = d.rider_id
     LEFT JOIN products p ON p.id = d.product_id
     LEFT JOIN one_time_orders o ON o.id = d.one_time_order_id
     LEFT JOIN delivery_proofs dp ON dp.delivery_id = d.id
     WHERE d.id = $1 OR d.one_time_order_id = $1
     LIMIT 1`,
    [id]
  );

  if (res.rows.length === 0) {
    throw new AppError('Order not found', 404, 'NOT_FOUND');
  }

  const r = res.rows[0];
  const items: Array<{
    productId: string;
    productName: string;
    unit: string;
    quantity: number;
    pricePaise: number;
  }> = [];

  if (r.source_type === 'subscription' && r.product_id && r.product_name) {
    items.push({
      productId: r.product_id,
      productName: r.product_name,
      unit: r.product_unit ?? '',
      quantity: r.quantity,
      pricePaise: Number(r.product_price ?? 0),
    });
  } else if (r.source_type === 'one_time' && Array.isArray(r.order_items)) {
    for (const it of r.order_items) {
      items.push({
        productId: it.productId,
        productName: it.name,
        unit: it.unit,
        quantity: it.quantity,
        pricePaise: Number(it.unitPricePaise ?? it.unitPrice ?? 0),
      });
    }
  }

  const totalAmountPaise =
    r.order_total_amount !== null
      ? Number(r.order_total_amount)
      : items.reduce((sum, it) => sum + it.pricePaise * it.quantity, 0);
  const podUrl = toPodDataUrl(r.photo_base64);

  return {
    id: r.id,
    orderId: r.one_time_order_id ?? r.id,
    deliveryId: r.id,
    stopSequence: r.route_order > 0 ? r.route_order : 1,
    deliveryDate: r.delivery_date,
    status: normalizeAdminDeliveryStatus(r.status),
    rawStatus: r.status,
    isSubscription: r.source_type === 'subscription',
    subscriptionId: r.subscription_id,
    customer: {
      id: r.customer_id,
      name: r.customer_name,
      phone: r.customer_phone ?? '',
      email: r.customer_email,
      address: r.customer_address ?? '',
      deliveryInstructions: r.delivery_instructions,
    },
    rider: r.rider_id
      ? { id: r.rider_id, name: r.rider_name ?? '', phone: r.rider_phone ?? '' }
      : null,
    proofOfDeliveryUrl: podUrl,
    proofOfDeliveryImages: podUrl ? [podUrl] : [],
    reason: r.not_delivered_reason,
    notes: r.delivery_instructions,
    items,
    totalAmountPaise,
    deliveredAt: r.delivered_at ? new Date(r.delivered_at).toISOString() : null,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: r.delivered_at ? new Date(r.delivered_at).toISOString() : new Date(r.created_at).toISOString(),
  };
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export async function updateAdminOrderDeliveryDate(id: string, deliveryDate: string) {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    throw new AppError('Invalid order ID', 400, 'VALIDATION_ERROR');
  }
  if (!isValidCalendarDate(deliveryDate)) {
    throw new AppError('deliveryDate must be a valid YYYY-MM-DD date', 400, 'VALIDATION_ERROR');
  }

  return withTransaction(async (client) => {
    const delivRes = await client.query<{
      id: string;
      delivery_date: string;
      source_type: 'subscription' | 'one_time';
      subscription_id: string | null;
      one_time_order_id: string | null;
      customer_id: string;
      rider_id: string | null;
    }>(
      `SELECT id, delivery_date::text, source_type, subscription_id, one_time_order_id, customer_id, rider_id
       FROM deliveries WHERE id = $1`,
      [id]
    );

    if (delivRes.rows.length > 0) {
      const d = delivRes.rows[0];
      const previousDeliveryDate = d.delivery_date;
      if (previousDeliveryDate !== deliveryDate) {
        if (d.source_type === 'subscription' && d.subscription_id) {
          const dup = await client.query(
            `SELECT id FROM deliveries WHERE delivery_date = $1 AND source_type = 'subscription' AND subscription_id = $2 AND id <> $3`,
            [deliveryDate, d.subscription_id, d.id]
          );
          if (dup.rows.length > 0) {
            throw new AppError(
              'A delivery for this subscription already exists on the target date',
              409,
              'CONFLICT'
            );
          }
        }
        if (d.source_type === 'one_time' && d.one_time_order_id) {
          const dup = await client.query(
            `SELECT id FROM deliveries WHERE delivery_date = $1 AND source_type = 'one_time' AND one_time_order_id = $2 AND id <> $3`,
            [deliveryDate, d.one_time_order_id, d.id]
          );
          if (dup.rows.length > 0) {
            throw new AppError(
              'A delivery for this order already exists on the target date',
              409,
              'CONFLICT'
            );
          }
        }
        await client.query(
          `UPDATE deliveries
           SET delivery_date = $1,
               rider_id = COALESCE(rider_id, (SELECT assigned_rider_id FROM users WHERE id = customer_id))
           WHERE id = $2`,
          [deliveryDate, d.id]
        );
        if (d.one_time_order_id) {
          await client.query(
            `UPDATE one_time_orders SET delivery_date = $1 WHERE id = $2`,
            [deliveryDate, d.one_time_order_id]
          );
        }
      }
      return {
        id: d.id,
        orderId: d.one_time_order_id ?? d.id,
        deliveryId: d.id,
        deliveryDate,
        previousDeliveryDate,
        updated: true,
        message: 'Delivery date updated for testing',
      };
    }

    const orderRes = await client.query<{
      id: string;
      delivery_date: string;
      customer_id: string;
    }>(`SELECT id, delivery_date::text, customer_id FROM one_time_orders WHERE id = $1`, [id]);

    if (orderRes.rows.length === 0) {
      throw new AppError('Order not found', 404, 'NOT_FOUND');
    }

    const o = orderRes.rows[0];
    const previousDeliveryDate = o.delivery_date;
    if (previousDeliveryDate !== deliveryDate) {
      await client.query(`UPDATE one_time_orders SET delivery_date = $1 WHERE id = $2`, [
        deliveryDate,
        o.id,
      ]);
      await client.query(
        `UPDATE deliveries
         SET delivery_date = $1,
             rider_id = COALESCE(rider_id, (SELECT assigned_rider_id FROM users WHERE id = customer_id))
         WHERE one_time_order_id = $2`,
        [deliveryDate, o.id]
      );
    }

    return {
      id: o.id,
      orderId: o.id,
      deliveryId: o.id,
      deliveryDate,
      previousDeliveryDate,
      updated: true,
      message: 'Delivery date updated for testing',
    };
  });
}

export async function bulkUpdateAdminOrderDeliveryDate(orderIds: string[], deliveryDate: string) {
  if (!isValidCalendarDate(deliveryDate)) {
    throw new AppError('deliveryDate must be a valid YYYY-MM-DD date', 400, 'VALIDATION_ERROR');
  }
  const results = [];
  for (const id of orderIds) {
    results.push(await updateAdminOrderDeliveryDate(id, deliveryDate));
  }
  return {
    deliveryDate,
    updatedCount: results.length,
    updated: true,
    results,
    message: 'Delivery date updated for testing',
  };
}
