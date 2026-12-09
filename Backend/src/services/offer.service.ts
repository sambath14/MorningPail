import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';

export interface OfferRow {
  id: string;
  code: string;
  title: string;
  description: string;
  type: 'recharge_bonus' | 'subscription_discount' | 'trial_price' | 'free_days';
  discount_type: 'percent' | 'flat' | null;
  value: number;
  min_amount_paise: number;
  max_discount_paise: number | null;
  trial_days: number | null;
  trial_price_paise: number | null;
  free_days: number | null;
  plan_days: number[] | null;
  eligibility: 'all' | 'new' | 'existing';
  per_customer_limit: number;
  total_limit: number | null;
  active: boolean;
  starts_at: Date | null;
  ends_at: Date | null;
}

function formatRupees(paise: number): string {
  const rupees = Math.floor(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}

export function buildOfferDisplayText(offer: OfferRow): string {
  if (offer.type === 'free_days' && offer.free_days) {
    return `${offer.free_days} free days${offer.min_amount_paise > 0 ? ` on ${formatRupees(offer.min_amount_paise)}+` : ''}`;
  }
  if (offer.type === 'trial_price' && offer.trial_price_paise !== null) {
    return `Trial at ${formatRupees(offer.trial_price_paise)}${offer.trial_days ? ` for ${offer.trial_days} days` : ''}`;
  }
  const noun = offer.type === 'recharge_bonus' ? 'bonus' : 'off';
  const valText =
    offer.discount_type === 'percent' ? `${offer.value}% ${noun}` : `${formatRupees(offer.value)} ${noun}`;
  const minText = offer.min_amount_paise > 0 ? ` on ${formatRupees(offer.min_amount_paise)}+` : '';
  const capText =
    offer.discount_type === 'percent' && offer.max_discount_paise
      ? ` (up to ${formatRupees(offer.max_discount_paise)})`
      : '';
  return `${valText}${minText}${capText}`;
}

export function computeOfferStatus(offer: {
  active: boolean;
  starts_at: Date | null;
  ends_at: Date | null;
}): 'scheduled' | 'active' | 'expired' | 'off' {
  if (!offer.active) return 'off';
  const now = new Date();
  if (offer.starts_at && now < new Date(offer.starts_at)) return 'scheduled';
  if (offer.ends_at && now > new Date(offer.ends_at)) return 'expired';
  return 'active';
}

export function toAdminOfferDto(row: OfferRow & { usedCount?: number; totalDiscountPaise?: number }) {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    type: row.type,
    discountType: row.discount_type,
    value: row.value,
    maxDiscountPaise: row.max_discount_paise,
    minAmountPaise: row.min_amount_paise,
    trialDays: row.trial_days,
    trialPricePaise: row.trial_price_paise,
    freeDays: row.free_days,
    planDays: row.plan_days,
    eligibility: row.eligibility,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    perCustomerLimit: row.per_customer_limit,
    totalLimit: row.total_limit,
    active: row.active,
    usedCount: row.usedCount ?? 0,
    totalDiscountPaise: row.totalDiscountPaise ?? 0,
    status: computeOfferStatus(row),
  };
}

export function calculateOfferImpact(
  offer: Pick<OfferRow, 'type' | 'discount_type' | 'value' | 'min_amount_paise' | 'max_discount_paise'>,
  baseAmount: number
): { discountAmount: number; bonusAmount: number } {
  if (baseAmount < offer.min_amount_paise) {
    throw new AppError(`Minimum amount for this offer is ${offer.min_amount_paise} paise`, 400);
  }

  let rawAmount = 0;
  if (offer.discount_type === 'percent') {
    rawAmount = Math.floor((baseAmount * offer.value) / 100);
    if (offer.max_discount_paise !== null) {
      rawAmount = Math.min(rawAmount, offer.max_discount_paise);
    }
  } else {
    rawAmount = offer.value;
  }

  if (offer.type === 'recharge_bonus') {
    return { discountAmount: 0, bonusAmount: rawAmount };
  }

  return { discountAmount: Math.min(rawAmount, baseAmount), bonusAmount: 0 };
}

export async function listActiveOffers() {
  const res = await query<OfferRow>(
    `SELECT * FROM offers
     WHERE active = true
       AND (starts_at IS NULL OR starts_at <= now())
       AND (ends_at IS NULL OR ends_at >= now())
     ORDER BY created_at DESC`
  );
  return res.rows.map((o) => ({
    id: o.id,
    title: o.title,
    type: o.type,
    discountType: o.discount_type,
    value: o.value,
    displayText: buildOfferDisplayText(o),
  }));
}

export async function evaluateOffer(code: string, customerId: string, baseAmount: number) {
  const res = await query<OfferRow>(
    `SELECT * FROM offers
     WHERE code = $1 AND active = true
       AND (starts_at IS NULL OR starts_at <= now())
       AND (ends_at IS NULL OR ends_at >= now())`,
    [code.toUpperCase()]
  );
  const offer = res.rows[0];
  if (!offer) {
    throw new AppError('Invalid or expired offer code', 400);
  }

  const [custUsageRes, totalUsageRes] = await Promise.all([
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM offer_usages WHERE offer_id = $1 AND customer_id = $2`,
      [offer.id, customerId]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM offer_usages WHERE offer_id = $1`,
      [offer.id]
    ),
  ]);

  if (Number(custUsageRes.rows[0].count) >= offer.per_customer_limit) {
    throw new AppError('Offer usage limit reached for this customer', 400);
  }
  if (offer.total_limit !== null && Number(totalUsageRes.rows[0].count) >= offer.total_limit) {
    throw new AppError('Offer total usage limit reached', 400);
  }

  const { discountAmount, bonusAmount } = calculateOfferImpact(offer, baseAmount);
  return { offer, discountAmount, bonusAmount };
}
