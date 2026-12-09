import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';
import {
  addDaysIST,
  daysBetweenIST,
  getDayOfWeekIST,
  getISTDateString,
  isAfterCutoffIST,
} from '../utils/istTime';
import { getSetting } from '../repositories/settings.repo';
import { findProductById } from '../repositories/product.repo';

export type Frequency = 'daily' | 'alternate' | 'weekdays';

export function isScheduledDeliveryDate(
  startDate: string,
  targetDate: string,
  frequency: Frequency
): boolean {
  const diff = daysBetweenIST(startDate, targetDate);
  if (diff < 0) return false;
  if (frequency === 'daily') return true;
  if (frequency === 'alternate') return diff % 2 === 0;
  if (frequency === 'weekdays') {
    const dow = getDayOfWeekIST(targetDate);
    return dow >= 1 && dow <= 5;
  }
  return false;
}

export function countScheduledDeliveries(
  startDate: string,
  planDays: number,
  frequency: Frequency
): number {
  let count = 0;
  for (let i = 0; i < planDays; i++) {
    const d = addDaysIST(startDate, i);
    if (isScheduledDeliveryDate(startDate, d, frequency)) {
      count++;
    }
  }
  return count;
}

export async function getEffectiveFromIST(): Promise<{
  effectiveFrom: string;
  afterCutoff: boolean;
  cutoff: string;
}> {
  const cutoff = await getSetting('order_cutoff_ist', '20:00');
  const afterCutoff = isAfterCutoffIST(cutoff);
  const today = getISTDateString();
  const effectiveFrom = addDaysIST(today, afterCutoff ? 2 : 1);
  return { effectiveFrom, afterCutoff, cutoff };
}

interface SubscriptionJoinRow {
  id: string;
  customer_id: string;
  product_id: string;
  product_name: string;
  product_unit: string;
  product_image: string | null;
  quantity: number;
  frequency: Frequency;
  plan_days: number;
  start_date: string;
  end_date: string;
  unit_price: number;
  total_deliveries: number;
  total_amount: number;
  status: string;
  pause_start: string | null;
  pause_end: string | null;
  created_at: Date;
}

function toSubscriptionDto(row: SubscriptionJoinRow, skippedDates: string[]) {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    productUnit: row.product_unit,
    productImage: row.product_image ?? null,
    quantity: row.quantity,
    frequency: row.frequency,
    planDays: row.plan_days,
    startDate: row.start_date,
    endDate: row.end_date,
    unitPricePaise: row.unit_price,
    pricePerDeliveryPaise: row.unit_price * row.quantity,
    totalDeliveries: row.total_deliveries,
    totalAmountPaise: row.total_amount,
    status: row.status,
    pauseStart: row.pause_start ?? null,
    pauseEnd: row.pause_end ?? null,
    skippedDates,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function listCustomerSubscriptions(customerId: string) {
  const res = await query<SubscriptionJoinRow>(
    `SELECT s.id, s.customer_id, s.product_id, p.name AS product_name, p.unit AS product_unit,
            p.image_url AS product_image, s.quantity, s.frequency, s.plan_days,
            s.start_date::text, s.end_date::text, s.unit_price, s.total_deliveries,
            s.total_amount, s.status, s.pause_start::text, s.pause_end::text, s.created_at
     FROM subscriptions s
     JOIN products p ON p.id = s.product_id
     WHERE s.customer_id = $1
     ORDER BY s.created_at DESC`,
    [customerId]
  );

  const subIds = res.rows.map((r) => r.id);
  const skipMap = new Map<string, string[]>();
  if (subIds.length > 0) {
    const skipsRes = await query<{ subscription_id: string; skip_date: string }>(
      `SELECT subscription_id, skip_date::text FROM subscription_skips
       WHERE subscription_id = ANY($1::uuid[]) ORDER BY skip_date ASC`,
      [subIds]
    );
    for (const sk of skipsRes.rows) {
      const arr = skipMap.get(sk.subscription_id) ?? [];
      arr.push(sk.skip_date);
      skipMap.set(sk.subscription_id, arr);
    }
  }

  return res.rows.map((r) => toSubscriptionDto(r, skipMap.get(r.id) ?? []));
}

export async function getSubscriptionDetail(customerId: string, subscriptionId: string) {
  const res = await query<SubscriptionJoinRow>(
    `SELECT s.id, s.customer_id, s.product_id, p.name AS product_name, p.unit AS product_unit,
            p.image_url AS product_image, s.quantity, s.frequency, s.plan_days,
            s.start_date::text, s.end_date::text, s.unit_price, s.total_deliveries,
            s.total_amount, s.status, s.pause_start::text, s.pause_end::text, s.created_at
     FROM subscriptions s
     JOIN products p ON p.id = s.product_id
     WHERE s.id = $1 AND s.customer_id = $2`,
    [subscriptionId, customerId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new AppError('Subscription not found', 404);
  }

  const [skipsRes, delivRes] = await Promise.all([
    query<{ skip_date: string }>(
      `SELECT skip_date::text FROM subscription_skips WHERE subscription_id = $1 ORDER BY skip_date ASC`,
      [subscriptionId]
    ),
    query<{ delivery_date: string; status: string }>(
      `SELECT delivery_date::text, status FROM deliveries
       WHERE subscription_id = $1 AND source_type = 'subscription'`,
      [subscriptionId]
    ),
  ]);

  const skippedDates = skipsRes.rows.map((r) => r.skip_date);
  const skipSet = new Set(skippedDates);
  const delivMap = new Map(delivRes.rows.map((d) => [d.delivery_date, d.status]));

  const today = getISTDateString();
  const nextDays: Array<{ date: string; status: string }> = [];
  for (let i = 0; i < 14; i++) {
    const d = addDaysIST(today, i);
    if (d < row.start_date || d > row.end_date) continue;
    if (!isScheduledDeliveryDate(row.start_date, d, row.frequency)) continue;

    const existingStatus = delivMap.get(d);
    let status = 'scheduled';
    if (existingStatus === 'delivered' || existingStatus === 'not_delivered') {
      status = existingStatus;
    } else if (skipSet.has(d)) {
      status = 'skipped';
    } else if (row.pause_start && row.pause_end && d >= row.pause_start && d <= row.pause_end) {
      status = 'paused';
    }
    nextDays.push({ date: d, status });
  }

  return {
    ...toSubscriptionDto(row, skippedDates),
    nextDays,
  };
}

export async function getCustomerCalendar(customerId: string, month: string) {
  const [year, mon] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const startMonth = `${month}-01`;
  const endMonth = `${month}-${String(daysInMonth).padStart(2, '0')}`;

  const [subsRes, ordersRes, delivsRes, skipsRes] = await Promise.all([
    query<SubscriptionJoinRow>(
      `SELECT s.id, s.customer_id, s.product_id, p.name AS product_name, p.unit AS product_unit,
              p.image_url AS product_image, s.quantity, s.frequency, s.plan_days,
              s.start_date::text, s.end_date::text, s.unit_price, s.total_deliveries,
              s.total_amount, s.status, s.pause_start::text, s.pause_end::text, s.created_at
       FROM subscriptions s
       JOIN products p ON p.id = s.product_id
       WHERE s.customer_id = $1 AND s.status IN ('active', 'paused', 'completed')
         AND s.start_date <= $3 AND s.end_date >= $2`,
      [customerId, startMonth, endMonth]
    ),
    query<{
      id: string;
      delivery_date: string;
      items: Array<{ productId: string; name: string; unit: string; quantity: number }>;
      status: string;
    }>(
      `SELECT id, delivery_date::text, items, status
       FROM one_time_orders
       WHERE customer_id = $1 AND delivery_date BETWEEN $2 AND $3 AND status != 'pending_payment'`,
      [customerId, startMonth, endMonth]
    ),
    query<{ delivery_date: string; subscription_id: string | null; one_time_order_id: string | null; status: string }>(
      `SELECT delivery_date::text, subscription_id, one_time_order_id, status
       FROM deliveries WHERE customer_id = $1 AND delivery_date BETWEEN $2 AND $3`,
      [customerId, startMonth, endMonth]
    ),
    query<{ subscription_id: string; skip_date: string }>(
      `SELECT ss.subscription_id, ss.skip_date::text
       FROM subscription_skips ss
       JOIN subscriptions s ON s.id = ss.subscription_id
       WHERE s.customer_id = $1 AND ss.skip_date BETWEEN $2 AND $3`,
      [customerId, startMonth, endMonth]
    ),
  ]);

  const skipSet = new Set(skipsRes.rows.map((r) => `${r.subscription_id}:${r.skip_date}`));
  const delivSubMap = new Map(
    delivsRes.rows.filter((d) => d.subscription_id).map((d) => [`${d.subscription_id}:${d.delivery_date}`, d.status])
  );

  const days: Array<{
    date: string;
    status: string;
    items: Array<{ productName: string; unit: string; qty: number; source: 'subscription' | 'one_time'; status: string }>;
  }> = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const d = `${month}-${String(day).padStart(2, '0')}`;
    const items: Array<{ productName: string; unit: string; qty: number; source: 'subscription' | 'one_time'; status: string }> = [];

    for (const s of subsRes.rows) {
      if (d < s.start_date || d > s.end_date) continue;
      if (!isScheduledDeliveryDate(s.start_date, d, s.frequency)) continue;
      let itemStatus = delivSubMap.get(`${s.id}:${d}`) ?? 'scheduled';
      if (itemStatus === 'scheduled' && skipSet.has(`${s.id}:${d}`)) itemStatus = 'skipped';
      else if (itemStatus === 'scheduled' && s.pause_start && s.pause_end && d >= s.pause_start && d <= s.pause_end) {
        itemStatus = 'paused';
      }
      items.push({
        productName: s.product_name,
        unit: s.product_unit,
        qty: s.quantity,
        source: 'subscription',
        status: itemStatus,
      });
    }

    for (const o of ordersRes.rows) {
      if (o.delivery_date !== d) continue;
      for (const it of o.items) {
        items.push({
          productName: it.name,
          unit: it.unit,
          qty: it.quantity,
          source: 'one_time',
          status: o.status,
        });
      }
    }

    const dayStatus = items.length === 0 ? 'empty' : items[0].status;
    days.push({ date: d, status: dayStatus, items });
  }

  return { month, days };
}

export async function createSubscription(
  customerId: string,
  input: {
    productId: string;
    quantity: number;
    frequency: Frequency;
    planDays: 7 | 14 | 28 | 30;
    startDate?: string;
  }
) {
  const product = await findProductById(input.productId);
  if (!product || !product.active) {
    throw new AppError('Product not found or inactive', 404);
  }
  if (!product.allow_subscription) {
    throw new AppError('Product does not allow subscriptions', 400, undefined, 'OPTION_NOT_ALLOWED');
  }
  if (!product.subscription_frequencies.includes(input.frequency)) {
    throw new AppError(
      `Frequency '${input.frequency}' is not allowed for this product`,
      400,
      undefined,
      'OPTION_NOT_ALLOWED'
    );
  }
  if (!product.subscription_plan_days.includes(input.planDays)) {
    throw new AppError(
      `Plan duration ${input.planDays} days is not allowed for this product`,
      400,
      undefined,
      'OPTION_NOT_ALLOWED'
    );
  }

  const { effectiveFrom, afterCutoff } = await getEffectiveFromIST();
  const startDate = input.startDate && input.startDate >= effectiveFrom ? input.startDate : effectiveFrom;
  const endDate = addDaysIST(startDate, input.planDays - 1);
  const totalDeliveries = countScheduledDeliveries(startDate, input.planDays, input.frequency);
  if (totalDeliveries <= 0) {
    throw new AppError('No deliveries scheduled in this plan window', 400);
  }
  const totalAmount = totalDeliveries * input.quantity * product.price;

  const res = await query<{ id: string }>(
    `INSERT INTO subscriptions
     (customer_id, product_id, quantity, frequency, plan_days, start_date, end_date, unit_price, total_deliveries, total_amount, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending_payment')
     RETURNING id`,
    [
      customerId,
      product.id,
      input.quantity,
      input.frequency,
      input.planDays,
      startDate,
      endDate,
      product.price,
      totalDeliveries,
      totalAmount,
    ]
  );

  const detail = await getSubscriptionDetail(customerId, res.rows[0].id);

  return {
    subscription: detail,
    effectiveFrom,
    message: afterCutoff
      ? `Cutoff passed; subscription starts from ${effectiveFrom}`
      : `Subscription starts from ${effectiveFrom}`,
  };
}

export async function skipSubscriptionDate(
  customerId: string,
  subscriptionId: string,
  skipDate: string
) {
  const { effectiveFrom, afterCutoff } = await getEffectiveFromIST();
  if (skipDate < effectiveFrom) {
    throw new AppError(
      afterCutoff
        ? `Cutoff passed; changes apply from ${effectiveFrom} onwards`
        : `Cannot skip before ${effectiveFrom}`,
      400
    );
  }

  const subRes = await query<{ id: string; customer_id: string; status: string }>(
    `SELECT id, customer_id, status FROM subscriptions WHERE id = $1`,
    [subscriptionId]
  );
  const sub = subRes.rows[0];
  if (!sub || sub.customer_id !== customerId) {
    throw new AppError('Subscription not found', 404);
  }
  if (sub.status !== 'active') {
    throw new AppError('Only active subscriptions can be skipped', 400);
  }

  await query(
    `INSERT INTO subscription_skips (subscription_id, skip_date)
     VALUES ($1, $2)
     ON CONFLICT (subscription_id, skip_date) DO NOTHING`,
    [subscriptionId, skipDate]
  );

  return {
    subscriptionId,
    skipDate,
    effectiveFrom,
    message: `Skipped delivery for ${skipDate}`,
  };
}

export async function pauseSubscription(
  customerId: string,
  subscriptionId: string,
  pauseStart: string,
  pauseEnd: string
) {
  const { effectiveFrom, afterCutoff } = await getEffectiveFromIST();
  if (pauseStart < effectiveFrom) {
    throw new AppError(
      afterCutoff
        ? `Cutoff passed; pause can start from ${effectiveFrom} onwards`
        : `Pause must start from ${effectiveFrom} onwards`,
      400
    );
  }
  if (pauseEnd < pauseStart) {
    throw new AppError('pauseEnd must be >= pauseStart', 400);
  }

  const res = await query<{ id: string }>(
    `UPDATE subscriptions
     SET pause_start = $1, pause_end = $2, status = 'paused', updated_at = now()
     WHERE id = $3 AND customer_id = $4 AND status IN ('active', 'paused')
     RETURNING id`,
    [pauseStart, pauseEnd, subscriptionId, customerId]
  );
  if (res.rows.length === 0) {
    throw new AppError('Subscription not found or cannot be paused', 404);
  }

  const detail = await getSubscriptionDetail(customerId, subscriptionId);

  return {
    subscription: detail,
    effectiveFrom,
    message: `Subscription paused from ${pauseStart} to ${pauseEnd}`,
  };
}

export async function cancelSubscription(customerId: string, subscriptionId: string) {
  const { effectiveFrom } = await getEffectiveFromIST();
  const res = await query<{ id: string }>(
    `UPDATE subscriptions
     SET status = 'cancelled', updated_at = now()
     WHERE id = $1 AND customer_id = $2 AND status IN ('active', 'paused', 'pending_payment')
     RETURNING id`,
    [subscriptionId, customerId]
  );
  if (res.rows.length === 0) {
    throw new AppError('Subscription not found or already cancelled', 404);
  }

  const detail = await getSubscriptionDetail(customerId, subscriptionId);

  return {
    subscription: detail,
    effectiveFrom,
    message: `Subscription cancelled (effective from ${effectiveFrom})`,
  };
}
