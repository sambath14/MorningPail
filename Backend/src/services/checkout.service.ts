import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env';
import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { applyWalletEntry } from './wallet.service';
import { evaluateOffer } from './offer.service';
import { getEffectiveFromIST } from './subscription.service';

const razorpay =
  env.razorpayKeyId && env.razorpayKeySecret
    ? new Razorpay({
        key_id: env.razorpayKeyId,
        key_secret: env.razorpayKeySecret,
      })
    : null;

export function verifyHmacSignature(payload: string | Buffer, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createCheckoutOrder(
  customerId: string,
  input: {
    purpose: 'checkout' | 'wallet_topup';
    walletTopupAmount?: number;
    subscriptionIds?: string[];
    oneTimeItems?: { productId: string; quantity: number }[];
    deliveryDate?: string;
    offerCode?: string;
  }
) {
  let subscriptionTotal = 0;
  let oneTimeTotal = 0;
  const resolvedOneTimeItems: {
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    unitPrice: number;
  }[] = [];

  if (input.purpose === 'wallet_topup') {
    if (!input.walletTopupAmount || input.walletTopupAmount < 100) {
      throw new AppError('Minimum topup amount is 100 paise', 400);
    }
    subscriptionTotal = input.walletTopupAmount;
  } else {
    if (input.subscriptionIds && input.subscriptionIds.length > 0) {
      const subRes = await query<{ id: string; total_amount: number }>(
        `SELECT id, total_amount FROM subscriptions
         WHERE id = ANY($1::uuid[]) AND customer_id = $2 AND status = 'pending_payment'`,
        [input.subscriptionIds, customerId]
      );
      if (subRes.rows.length !== input.subscriptionIds.length) {
        throw new AppError('One or more subscriptions not found or not pending payment', 400);
      }
      subscriptionTotal = subRes.rows.reduce((sum, s) => sum + s.total_amount, 0);
    }

    if (input.oneTimeItems && input.oneTimeItems.length > 0) {
      for (const item of input.oneTimeItems) {
        const prodRes = await query<{
          id: string;
          name: string;
          unit: string;
          price: number;
          allow_one_time: boolean;
          active: boolean;
        }>(`SELECT id, name, unit, price, allow_one_time, active FROM products WHERE id = $1`, [
          item.productId,
        ]);
        const prod = prodRes.rows[0];
        if (!prod || !prod.active || !prod.allow_one_time) {
          throw new AppError(`Product ${item.productId} is not available for one-time order`, 400);
        }
        oneTimeTotal += prod.price * item.quantity;
        resolvedOneTimeItems.push({
          productId: prod.id,
          name: prod.name,
          unit: prod.unit,
          quantity: item.quantity,
          unitPrice: prod.price,
        });
      }
    }
  }

  const baseAmount = subscriptionTotal + oneTimeTotal;
  if (baseAmount < 100) {
    throw new AppError('Minimum order amount is 100 paise', 400);
  }

  let discountAmount = 0;
  let bonusAmount = 0;
  let offerId: string | null = null;

  if (input.offerCode) {
    const evalRes = await evaluateOffer(input.offerCode, customerId, baseAmount);
    discountAmount = evalRes.discountAmount;
    bonusAmount = evalRes.bonusAmount;
    offerId = evalRes.offer.id;
  }

  const payableAmount = Math.max(100, baseAmount - discountAmount);
  const { effectiveFrom } = await getEffectiveFromIST();
  const deliveryDate =
    input.deliveryDate && input.deliveryDate >= effectiveFrom ? input.deliveryDate : effectiveFrom;

  let razorpayOrderId = `order_mock_${crypto.randomUUID().slice(0, 12)}`;
  if (razorpay && !env.razorpayKeyId.includes('placeholder')) {
    const rzpOrder = await razorpay.orders.create({
      amount: payableAmount,
      currency: 'INR',
      receipt: `mp_${Date.now()}`,
    });
    razorpayOrderId = rzpOrder.id;
  }

  const metadata = {
    subscriptionIds: input.subscriptionIds ?? [],
    subscriptionTotal,
    oneTimeItems: resolvedOneTimeItems,
    oneTimeTotal,
    deliveryDate,
    offerId,
    bonusAmount,
  };

  await query(
    `INSERT INTO payment_transactions (customer_id, razorpay_order_id, amount, status, purpose, metadata)
     VALUES ($1, $2, $3, 'created', $4, $5)`,
    [customerId, razorpayOrderId, payableAmount, input.purpose, JSON.stringify(metadata)]
  );

  return {
    razorpayOrderId,
    amount: payableAmount,
    currency: 'INR',
    keyId: env.razorpayKeyId,
  };
}

export async function settlePayment(
  razorpayOrderId: string,
  razorpayPaymentId: string
) {
  return withTransaction(async (client) => {
    const txRes = await client.query<{
      id: string;
      customer_id: string;
      amount: number;
      status: string;
      purpose: string;
      metadata: {
        subscriptionIds?: string[];
        subscriptionTotal?: number;
        oneTimeItems?: unknown[];
        oneTimeTotal?: number;
        deliveryDate?: string;
        offerId?: string | null;
        bonusAmount?: number;
      };
    }>(
      `SELECT id, customer_id, amount, status, purpose, metadata
       FROM payment_transactions
       WHERE razorpay_order_id = $1 FOR UPDATE`,
      [razorpayOrderId]
    );

    const tx = txRes.rows[0];
    if (!tx) {
      throw new AppError('Payment transaction not found', 404);
    }

    if (tx.status === 'paid') {
      return { alreadyProcessed: true, transactionId: tx.id };
    }

    // Ensure razorpay_payment_id is unique
    await client.query(
      `UPDATE payment_transactions
       SET status = 'paid', razorpay_payment_id = $1, paid_at = now()
       WHERE id = $2`,
      [razorpayPaymentId, tx.id]
    );

    const meta = tx.metadata;
    const subTotal = meta.subscriptionTotal ?? 0;
    const bonus = meta.bonusAmount ?? 0;

    // 1. Credit wallet for subscription items / topup + bonus
    if (subTotal > 0) {
      await applyWalletEntry(
        {
          customerId: tx.customer_id,
          type: 'credit',
          amount: subTotal,
          source: 'razorpay',
          reason: `Razorpay payment ${razorpayPaymentId}`,
          idempotencyKey: `rzp:${razorpayPaymentId}`,
        },
        client
      );
    }
    if (bonus > 0) {
      await applyWalletEntry(
        {
          customerId: tx.customer_id,
          type: 'credit',
          amount: bonus,
          source: 'bonus',
          reason: `Offer bonus for payment ${razorpayPaymentId}`,
          idempotencyKey: `rzp_bonus:${razorpayPaymentId}`,
        },
        client
      );
    }

    // 2. Activate subscriptions
    if (meta.subscriptionIds && meta.subscriptionIds.length > 0) {
      await client.query(
        `UPDATE subscriptions
         SET status = 'active', updated_at = now()
         WHERE id = ANY($1::uuid[]) AND customer_id = $2 AND status = 'pending_payment'`,
        [meta.subscriptionIds, tx.customer_id]
      );
    }

    // 3. Create paid one-time order (NEVER touch wallet)
    if (meta.oneTimeItems && meta.oneTimeItems.length > 0 && meta.oneTimeTotal) {
      await client.query(
        `INSERT INTO one_time_orders
         (customer_id, delivery_date, items, total_amount, status, razorpay_order_id, razorpay_payment_id)
         VALUES ($1, $2, $3, $4, 'paid', $5, $6)
         ON CONFLICT (razorpay_payment_id) DO NOTHING`,
        [
          tx.customer_id,
          meta.deliveryDate,
          JSON.stringify(meta.oneTimeItems),
          meta.oneTimeTotal,
          razorpayOrderId,
          razorpayPaymentId,
        ]
      );
    }

    // 4. Record offer usage
    if (meta.offerId) {
      await client.query(
        `INSERT INTO offer_usages (offer_id, customer_id, payment_transaction_id)
         VALUES ($1, $2, $3)`,
        [meta.offerId, tx.customer_id, tx.id]
      );
    }

    return { alreadyProcessed: false, transactionId: tx.id };
  });
}

export async function verifyAndSettle(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
) {
  const valid = verifyHmacSignature(
    `${razorpayOrderId}|${razorpayPaymentId}`,
    razorpaySignature,
    env.razorpayKeySecret
  );
  if (!valid) {
    throw new AppError('Invalid Razorpay signature', 400);
  }
  return settlePayment(razorpayOrderId, razorpayPaymentId);
}
