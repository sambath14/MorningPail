import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env';
import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { addDaysIST } from '../utils/istTime';
import { applyWalletEntry } from './wallet.service';
import { notifyCustomer } from './customer-notification.service';
import { evaluateOffer, listActiveOffers } from './offer.service';
import {
  countScheduledDeliveries,
  Frequency,
  getEffectiveFromIST,
} from './subscription.service';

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

export type CartLineInput =
  | {
      type: 'subscription';
      productId: string;
      qty: number;
      frequency: Frequency;
      weekdays?: number[];
      planDays: 7 | 14 | 28 | 30;
    }
  | {
      type: 'one_time';
      productId: string;
      qty: number;
    }
  | {
      type: 'recharge';
      amountPaise: number;
    };

export async function previewCart(
  customerId: string,
  input: { lines: CartLineInput[]; offerCode?: string }
) {
  const { effectiveFrom, afterCutoff } = await getEffectiveFromIST();
  const cutoffMsg = afterCutoff
    ? `Order cutoff passed; starts from ${effectiveFrom}`
    : undefined;

  let subscriptionTotalPaise = 0;
  let oneTimeTotalPaise = 0;
  let rechargeTotalPaise = 0;

  const resolvedLines: Array<{
    type: CartLineInput['type'];
    productId?: string;
    productName?: string;
    productUnit?: string;
    qty: number;
    deliveries?: number;
    frequency?: Frequency;
    planDays?: number;
    unitPricePaise: number;
    linePaise: number;
    effectiveFrom: string;
    message?: string;
  }> = [];

  for (const line of input.lines) {
    if (line.type === 'recharge') {
      rechargeTotalPaise += line.amountPaise;
      resolvedLines.push({
        type: 'recharge',
        qty: 1,
        unitPricePaise: line.amountPaise,
        linePaise: line.amountPaise,
        effectiveFrom,
      });
      continue;
    }

    const prodRes = await query<{
      id: string;
      name: string;
      unit: string;
      price: number;
      allow_subscription: boolean;
      allow_one_time: boolean;
      subscription_frequencies: string[];
      subscription_plan_days: number[];
      active: boolean;
    }>(`SELECT * FROM products WHERE id = $1`, [line.productId]);
    const prod = prodRes.rows[0];
    if (!prod || !prod.active) {
      throw new AppError(`Product ${line.productId} not found or inactive`, 404);
    }

    if (line.type === 'subscription') {
      if (!prod.allow_subscription) {
        throw new AppError(`${prod.name} does not allow subscriptions`, 400);
      }
      if (!prod.subscription_frequencies.includes(line.frequency)) {
        throw new AppError(`Frequency '${line.frequency}' not allowed for ${prod.name}`, 400);
      }
      if (!prod.subscription_plan_days.includes(line.planDays)) {
        throw new AppError(`Plan ${line.planDays} days not allowed for ${prod.name}`, 400);
      }

      const deliveries = countScheduledDeliveries(effectiveFrom, line.planDays, line.frequency);
      const linePaise = deliveries * line.qty * prod.price;
      subscriptionTotalPaise += linePaise;
      resolvedLines.push({
        type: 'subscription',
        productId: prod.id,
        productName: prod.name,
        productUnit: prod.unit,
        qty: line.qty,
        deliveries,
        frequency: line.frequency,
        planDays: line.planDays,
        unitPricePaise: prod.price,
        linePaise,
        effectiveFrom,
        ...(cutoffMsg ? { message: cutoffMsg } : {}),
      });
    } else {
      if (!prod.allow_one_time) {
        throw new AppError(`${prod.name} does not allow one-time orders`, 400);
      }
      const linePaise = line.qty * prod.price;
      oneTimeTotalPaise += linePaise;
      resolvedLines.push({
        type: 'one_time',
        productId: prod.id,
        productName: prod.name,
        productUnit: prod.unit,
        qty: line.qty,
        unitPricePaise: prod.price,
        linePaise,
        effectiveFrom,
        ...(cutoffMsg ? { message: cutoffMsg } : {}),
      });
    }
  }

  const baseAmount = subscriptionTotalPaise + rechargeTotalPaise + oneTimeTotalPaise;
  if (baseAmount < 100) {
    throw new AppError('Minimum order amount is 100 paise', 400);
  }

  let discountAmount = 0;
  let bonusPaise = 0;
  let offerId: string | null = null;

  if (input.offerCode) {
    const evalRes = await evaluateOffer(input.offerCode, customerId, baseAmount);
    discountAmount = evalRes.discountAmount;
    bonusPaise = evalRes.bonusAmount;
    offerId = evalRes.offer.id;
  }

  const payablePaise = Math.max(100, baseAmount - discountAmount);
  const walletCreditPaise = subscriptionTotalPaise + rechargeTotalPaise + bonusPaise;

  // Build nudges for active offers close to min_amount
  const activeOffers = await listActiveOffers();
  const nudges: Array<{ offerId: string; message: string; amountNeededPaise: number }> = [];
  const fullOffersRes = await query<{ id: string; title: string; min_amount_paise: number }>(
    `SELECT id, title, min_amount_paise FROM offers WHERE active = true AND min_amount_paise > $1 ORDER BY min_amount_paise ASC LIMIT 2`,
    [baseAmount]
  );
  for (const o of fullOffersRes.rows) {
    const match = activeOffers.find((a) => a.id === o.id);
    nudges.push({
      offerId: o.id,
      message: match ? `Add more to unlock: ${match.displayText}` : o.title,
      amountNeededPaise: o.min_amount_paise - baseAmount,
    });
  }

  return {
    lines: resolvedLines,
    subscriptionTotalPaise,
    bonusPaise,
    oneTimeTotalPaise,
    payablePaise,
    walletCreditPaise,
    nudges,
    _internal: { offerId, discountAmount, effectiveFrom },
  };
}

export async function createCheckoutOrder(
  customerId: string,
  input: {
    lines: CartLineInput[];
    expectedPayablePaise?: number;
    deliveryDate?: string;
    offerCode?: string;
  }
) {
  // Verify customer has a confirmed location
  const userRes = await query<{ address: string | null; lat: number | null; lng: number | null }>(
    `SELECT address, lat, lng FROM users WHERE id = $1`,
    [customerId]
  );
  const user = userRes.rows[0];
  if (!user || !user.address || user.lat === null || user.lng === null) {
    throw new AppError(
      'Confirmed delivery location is required before checkout',
      422,
      undefined,
      'LOCATION_REQUIRED'
    );
  }

  const fullPreview = await previewCart(customerId, input);
  const { _internal, ...publicPreview } = fullPreview;

  if (
    input.expectedPayablePaise !== undefined &&
    publicPreview.payablePaise !== input.expectedPayablePaise
  ) {
    throw new AppError(
      'Cart payable amount has changed',
      409,
      undefined,
      'PRICE_CHANGED',
      { preview: publicPreview }
    );
  }

  const deliveryDate =
    input.deliveryDate && input.deliveryDate >= _internal.effectiveFrom
      ? input.deliveryDate
      : _internal.effectiveFrom;

  let razorpayOrderId = `order_mock_${crypto.randomUUID().slice(0, 12)}`;
  const hasRealRazorpay =
    Boolean(env.razorpayKeyId && env.razorpayKeySecret) &&
    !env.razorpayKeyId.includes('placeholder') &&
    !env.razorpayKeySecret.includes('placeholder');

  if (env.nodeEnv === 'production' && !hasRealRazorpay) {
    throw new AppError(
      'Razorpay credentials are not configured',
      503,
      undefined,
      'RAZORPAY_NOT_CONFIGURED'
    );
  }

  if (razorpay && hasRealRazorpay) {
    const rzpOrder = await razorpay.orders.create({
      amount: publicPreview.payablePaise,
      currency: 'INR',
      receipt: `mp_${Date.now()}`,
    });
    razorpayOrderId = rzpOrder.id;
  }

  const metadata = {
    lines: publicPreview.lines,
    subscriptionTotalPaise: publicPreview.subscriptionTotalPaise,
    oneTimeTotalPaise: publicPreview.oneTimeTotalPaise,
    walletCreditPaise: publicPreview.walletCreditPaise,
    bonusPaise: publicPreview.bonusPaise,
    deliveryDate,
    offerId: _internal.offerId,
    discountAmount: _internal.discountAmount,
  };

  const insertRes = await query<{ id: string }>(
    `INSERT INTO payment_transactions (customer_id, razorpay_order_id, amount, status, purpose, metadata)
     VALUES ($1, $2, $3, 'created', 'checkout', $4)
     RETURNING id`,
    [customerId, razorpayOrderId, publicPreview.payablePaise, JSON.stringify(metadata)]
  );

  const { effectiveFrom, afterCutoff, cutoff } = await getEffectiveFromIST();

  return {
    paymentId: insertRes.rows[0].id,
    orderId: razorpayOrderId,
    amountPaise: publicPreview.payablePaise,
    currency: 'INR',
    keyId: env.razorpayKeyId,
    afterCutoff,
    effectiveDeliveryDate: effectiveFrom,
    cutoffTimeIst: cutoff,
  };
}

export async function settlePayment(razorpayOrderId: string, razorpayPaymentId: string) {
  const settlement = await withTransaction(async (client) => {
    const txRes = await client.query<{
      id: string;
      customer_id: string;
      amount: number;
      status: string;
      metadata: {
        lines?: Array<{
          type: 'subscription' | 'one_time' | 'recharge';
          productId?: string;
          productName?: string;
          productUnit?: string;
          qty: number;
          deliveries?: number;
          frequency?: Frequency;
          planDays?: number;
          unitPricePaise: number;
          linePaise: number;
          effectiveFrom: string;
        }>;
        subscriptionTotalPaise?: number;
        oneTimeTotalPaise?: number;
        walletCreditPaise?: number;
        bonusPaise?: number;
        deliveryDate?: string;
        offerId?: string | null;
        discountAmount?: number;
      };
    }>(
      `SELECT id, customer_id, amount, status, metadata
       FROM payment_transactions
       WHERE razorpay_order_id = $1 FOR UPDATE`,
      [razorpayOrderId]
    );

    const tx = txRes.rows[0];
    if (!tx) {
      throw new AppError('Payment transaction not found', 404);
    }

    const meta = tx.metadata;
    const walletCreditPaise = meta.walletCreditPaise ?? 0;

    if (tx.status === 'paid') {
      return {
        status: 'paid' as const,
        walletCreditPaise,
        alreadyProcessed: true,
        customerId: tx.customer_id,
      };
    }

    await client.query(
      `UPDATE payment_transactions
       SET status = 'paid', razorpay_payment_id = $1, paid_at = now()
       WHERE id = $2`,
      [razorpayPaymentId, tx.id]
    );

    const creditBase = walletCreditPaise - (meta.bonusPaise ?? 0);
    if (creditBase > 0) {
      await applyWalletEntry(
        {
          customerId: tx.customer_id,
          type: 'credit',
          amount: creditBase,
          source: 'razorpay',
          reason: `Razorpay payment ${razorpayPaymentId}`,
          idempotencyKey: `rzp:${razorpayPaymentId}`,
        },
        client
      );
    }

    if ((meta.bonusPaise ?? 0) > 0) {
      await applyWalletEntry(
        {
          customerId: tx.customer_id,
          type: 'credit',
          amount: meta.bonusPaise!,
          source: 'bonus',
          reason: `Offer bonus for payment ${razorpayPaymentId}`,
          idempotencyKey: `rzp_bonus:${razorpayPaymentId}`,
        },
        client
      );
    }

    // Activate subscriptions & create one-time orders from lines
    const oneTimeItems: unknown[] = [];
    for (const line of meta.lines ?? []) {
      if (line.type === 'subscription' && line.productId && line.frequency && line.planDays && line.deliveries) {
        const endDate = addDaysIST(line.effectiveFrom, line.planDays - 1);
        await client.query(
          `INSERT INTO subscriptions
           (customer_id, product_id, quantity, frequency, plan_days, start_date, end_date, unit_price, total_deliveries, total_amount, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active')`,
          [
            tx.customer_id,
            line.productId,
            line.qty,
            line.frequency,
            line.planDays,
            line.effectiveFrom,
            endDate,
            line.unitPricePaise,
            line.deliveries,
            line.linePaise,
          ]
        );
      } else if (line.type === 'one_time' && line.productId) {
        oneTimeItems.push({
          productId: line.productId,
          name: line.productName,
          unit: line.productUnit,
          quantity: line.qty,
          unitPrice: line.unitPricePaise,
        });
      }
    }

    if (oneTimeItems.length > 0 && (meta.oneTimeTotalPaise ?? 0) > 0) {
      await client.query(
        `INSERT INTO one_time_orders
         (customer_id, delivery_date, items, total_amount, status, razorpay_order_id, razorpay_payment_id)
         VALUES ($1, $2, $3, $4, 'paid', $5, $6)
         ON CONFLICT (razorpay_payment_id) DO NOTHING`,
        [
          tx.customer_id,
          meta.deliveryDate,
          JSON.stringify(oneTimeItems),
          meta.oneTimeTotalPaise,
          razorpayOrderId,
          razorpayPaymentId,
        ]
      );
    }

    if (meta.offerId) {
      await client.query(
        `INSERT INTO offer_usages (offer_id, customer_id, payment_transaction_id, discount_amount)
         VALUES ($1, $2, $3, $4)`,
        [meta.offerId, tx.customer_id, tx.id, meta.discountAmount ?? 0]
      );
    }

    return {
      status: 'paid' as const,
      walletCreditPaise,
      alreadyProcessed: false,
      customerId: tx.customer_id,
    };
  });

  if (!settlement.alreadyProcessed) {
    try {
      await notifyCustomer(settlement.customerId, {
        title: 'Payment Successful',
        body: 'Your payment was successful. Your wallet has been updated.',
        type: 'payment',
        data: {
          type: 'PAYMENT_SUCCESS',
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
        },
      });
    } catch (error) {
      console.error('Failed to send payment success notification.', error);
    }
  }

  return {
    status: settlement.status,
    walletCreditPaise: settlement.walletCreditPaise,
    alreadyProcessed: settlement.alreadyProcessed,
  };
}

export async function verifyAndSettle(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
) {
  if (!env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay key secret is not configured',
      503,
      undefined,
      'RAZORPAY_NOT_CONFIGURED'
    );
  }
  const valid = verifyHmacSignature(
    `${razorpayOrderId}|${razorpayPaymentId}`,
    razorpaySignature,
    env.razorpayKeySecret
  );
  if (!valid) {
    throw new AppError('Invalid Razorpay signature', 400);
  }
  const res = await settlePayment(razorpayOrderId, razorpayPaymentId);
  return { status: res.status, walletCreditPaise: res.walletCreditPaise };
}

export async function markPaymentFailed(
  razorpayOrderId: string,
  razorpayPaymentId: string | null,
  failureReason: string | null,
  failureCode: string | null,
  eventId?: string | null
) {
  const failure = await withTransaction(async (client) => {
    const txRes = await client.query<{
      id: string;
      customer_id: string;
      status: string;
      metadata: Record<string, unknown>;
    }>(
      `SELECT id, customer_id, status, metadata FROM payment_transactions WHERE razorpay_order_id = $1 FOR UPDATE`,
      [razorpayOrderId]
    );
    const tx = txRes.rows[0];
    if (!tx) {
      return { status: 'ignored' as const, alreadyProcessed: false, customerId: null };
    }
    if (tx.status === 'paid') {
      return { status: 'paid' as const, alreadyProcessed: true, customerId: tx.customer_id };
    }
    if (tx.status === 'failed') {
      return { status: 'failed' as const, alreadyProcessed: true, customerId: tx.customer_id };
    }

    const updatedMeta = {
      ...(tx.metadata ?? {}),
      failureReason: failureReason ?? 'Payment failed',
      failureCode: failureCode ?? null,
      failedAt: new Date().toISOString(),
      ...(eventId ? { lastWebhookEventId: eventId } : {}),
    };

    await client.query(
      `UPDATE payment_transactions
       SET status = 'failed',
           razorpay_payment_id = COALESCE(razorpay_payment_id, $1),
           metadata = $2
       WHERE id = $3`,
      [razorpayPaymentId, JSON.stringify(updatedMeta), tx.id]
    );

    return { status: 'failed' as const, alreadyProcessed: false, customerId: tx.customer_id };
  });

  if (!failure.alreadyProcessed && failure.customerId) {
    try {
      await notifyCustomer(failure.customerId, {
        title: 'Payment Failed',
        body: 'Your payment could not be completed. Please try again or choose another payment method.',
        type: 'payment',
        data: {
          type: 'PAYMENT_FAILED',
          orderId: razorpayOrderId,
          ...(razorpayPaymentId ? { paymentId: razorpayPaymentId } : {}),
        },
      });
    } catch (error) {
      console.error('Failed to send payment failure notification.', error);
    }
  }

  return { status: failure.status, alreadyProcessed: failure.alreadyProcessed };
}

export async function getCheckoutStatus(customerId: string, paymentId: string) {
  const res = await query<{ status: 'created' | 'paid' | 'failed' }>(
    `SELECT status FROM payment_transactions WHERE id = $1 AND customer_id = $2`,
    [paymentId, customerId]
  );
  if (res.rows.length === 0) {
    throw new AppError('Payment not found', 404);
  }
  const raw = res.rows[0].status;
  return { status: raw === 'created' ? 'pending' : raw };
}
