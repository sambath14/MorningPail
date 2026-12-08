import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';

export interface OfferRow {
  id: string;
  code: string;
  title: string;
  description: string;
  type: 'percentage' | 'fixed' | 'trial' | 'recharge_bonus' | 'free_days';
  value: number;
  min_amount: number;
  max_discount: number | null;
  per_customer_limit: number;
  active: boolean;
}

export async function listActiveOffers() {
  const res = await query<OfferRow>(
    `SELECT * FROM offers
     WHERE active = true
       AND (valid_from IS NULL OR valid_from <= now())
       AND (valid_until IS NULL OR valid_until >= now())
     ORDER BY created_at DESC`
  );
  return res.rows;
}

export async function evaluateOffer(code: string, customerId: string, baseAmount: number) {
  const res = await query<OfferRow>(
    `SELECT * FROM offers
     WHERE code = $1 AND active = true
       AND (valid_from IS NULL OR valid_from <= now())
       AND (valid_until IS NULL OR valid_until >= now())`,
    [code.toUpperCase()]
  );
  const offer = res.rows[0];
  if (!offer) {
    throw new AppError('Invalid or expired offer code', 400);
  }
  if (baseAmount < offer.min_amount) {
    throw new AppError(`Minimum amount for this offer is ${offer.min_amount} paise`, 400);
  }

  const usageRes = await query<{ count: string }>(
    `SELECT COUNT(*) AS count FROM offer_usages WHERE offer_id = $1 AND customer_id = $2`,
    [offer.id, customerId]
  );
  if (Number(usageRes.rows[0].count) >= offer.per_customer_limit) {
    throw new AppError('Offer usage limit reached for this customer', 400);
  }

  let discountAmount = 0;
  let bonusAmount = 0;

  if (offer.type === 'percentage') {
    discountAmount = Math.floor((baseAmount * offer.value) / 100);
    if (offer.max_discount !== null) {
      discountAmount = Math.min(discountAmount, offer.max_discount);
    }
  } else if (offer.type === 'fixed' || offer.type === 'trial') {
    discountAmount = Math.min(offer.value, baseAmount);
  } else if (offer.type === 'recharge_bonus') {
    bonusAmount = offer.value;
  }

  return { offer, discountAmount, bonusAmount };
}
