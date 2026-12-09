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
  if (frequency === 'alternate') return diff % 2 === 0; // day 0, 2, 4... anchored to start_date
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

export async function listCustomerSubscriptions(customerId: string) {
  const res = await query(
    `SELECT s.*, p.name AS product_name, p.unit AS product_unit, p.image_url AS product_image
     FROM subscriptions s
     JOIN products p ON p.id = s.product_id
     WHERE s.customer_id = $1
     ORDER BY s.created_at DESC`,
    [customerId]
  );
  return res.rows;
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
    throw new AppError('Product does not allow subscriptions', 400);
  }
  if (!product.subscription_frequencies.includes(input.frequency)) {
    throw new AppError(`Frequency '${input.frequency}' is not allowed for this product`, 400);
  }
  if (!product.subscription_plan_days.includes(input.planDays)) {
    throw new AppError(`Plan duration ${input.planDays} days is not allowed for this product`, 400);
  }

  const { effectiveFrom, afterCutoff } = await getEffectiveFromIST();
  const startDate = input.startDate && input.startDate >= effectiveFrom ? input.startDate : effectiveFrom;
  const endDate = addDaysIST(startDate, input.planDays - 1);
  const totalDeliveries = countScheduledDeliveries(startDate, input.planDays, input.frequency);
  if (totalDeliveries <= 0) {
    throw new AppError('No deliveries scheduled in this plan window', 400);
  }
  const totalAmount = totalDeliveries * input.quantity * product.price;

  const res = await query(
    `INSERT INTO subscriptions
     (customer_id, product_id, quantity, frequency, plan_days, start_date, end_date, unit_price, total_deliveries, total_amount, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending_payment')
     RETURNING *`,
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

  return {
    subscription: res.rows[0],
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

  const res = await query(
    `UPDATE subscriptions
     SET pause_start = $1, pause_end = $2, status = 'paused', updated_at = now()
     WHERE id = $3 AND customer_id = $4 AND status IN ('active', 'paused')
     RETURNING *`,
    [pauseStart, pauseEnd, subscriptionId, customerId]
  );
  if (res.rows.length === 0) {
    throw new AppError('Subscription not found or cannot be paused', 404);
  }

  return {
    subscription: res.rows[0],
    effectiveFrom,
    message: `Subscription paused from ${pauseStart} to ${pauseEnd}`,
  };
}

export async function cancelSubscription(customerId: string, subscriptionId: string) {
  const { effectiveFrom } = await getEffectiveFromIST();
  const res = await query(
    `UPDATE subscriptions
     SET status = 'cancelled', updated_at = now()
     WHERE id = $1 AND customer_id = $2 AND status IN ('active', 'paused', 'pending_payment')
     RETURNING *`,
    [subscriptionId, customerId]
  );
  if (res.rows.length === 0) {
    throw new AppError('Subscription not found or already cancelled', 404);
  }
  return {
    subscription: res.rows[0],
    effectiveFrom,
    message: `Subscription cancelled (effective from ${effectiveFrom})`,
  };
}
