import crypto from 'crypto';
import { describe, it, expect, vi } from 'vitest';
import type { PoolClient } from 'pg';
import {
  addDaysIST,
  daysBetweenIST,
  getDayOfWeekIST,
  getISTTimeString,
  isAfterCutoffIST,
} from '../utils/istTime';
import {
  countScheduledDeliveries,
  isScheduledDeliveryDate,
} from '../services/subscription.service';
import { verifyHmacSignature, settlePayment, createCheckoutOrder } from '../services/checkout.service';
import { applyWalletEntry } from '../services/wallet.service';
import { calculateOfferImpact, evaluateOffer } from '../services/offer.service';
import * as db from '../config/db';

describe('IST Time & Cutoff/Lockout Utilities', () => {
  it('adds days accurately in YYYY-MM-DD', () => {
    expect(addDaysIST('2026-12-08', 1)).toBe('2026-12-09');
    expect(addDaysIST('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('computes daysBetweenIST', () => {
    expect(daysBetweenIST('2026-12-08', '2026-12-10')).toBe(2);
    expect(daysBetweenIST('2026-12-08', '2026-12-08')).toBe(0);
  });

  it('checks order cutoff in IST (20:00)', () => {
    const after = new Date('2026-12-08T15:00:00Z'); // 20:30 IST
    expect(isAfterCutoffIST('20:00', after)).toBe(true);

    const before = new Date('2026-12-08T14:00:00Z'); // 19:30 IST
    expect(isAfterCutoffIST('20:00', before)).toBe(false);
  });

  it('checks rider lockout in IST (07:00)', () => {
    const beforeLockout = new Date('2026-12-08T01:15:00Z'); // 06:45 IST
    expect(getISTTimeString(beforeLockout) < '07:00').toBe(true);

    const afterLockout = new Date('2026-12-08T01:45:00Z'); // 07:15 IST
    expect(getISTTimeString(afterLockout) >= '07:00').toBe(true);
  });
});

describe('Subscription Schedule Logic', () => {
  it('handles daily frequency for 7, 14, 28, 30 days', () => {
    expect(countScheduledDeliveries('2026-12-08', 7, 'daily')).toBe(7);
    expect(countScheduledDeliveries('2026-12-08', 14, 'daily')).toBe(14);
    expect(countScheduledDeliveries('2026-12-08', 28, 'daily')).toBe(28);
    expect(countScheduledDeliveries('2026-12-08', 30, 'daily')).toBe(30);
  });

  it('handles alternate frequency anchored to start_date (day 1, 3, 5...)', () => {
    expect(isScheduledDeliveryDate('2026-12-08', '2026-12-08', 'alternate')).toBe(true);
    expect(isScheduledDeliveryDate('2026-12-08', '2026-12-09', 'alternate')).toBe(false);
    expect(isScheduledDeliveryDate('2026-12-08', '2026-12-10', 'alternate')).toBe(true);
    expect(countScheduledDeliveries('2026-12-08', 7, 'alternate')).toBe(4);
    expect(countScheduledDeliveries('2026-12-08', 30, 'alternate')).toBe(15);
  });

  it('handles weekdays frequency (Mon-Fri)', () => {
    expect(getDayOfWeekIST('2026-12-08')).toBe(2); // Tuesday
    expect(countScheduledDeliveries('2026-12-08', 7, 'weekdays')).toBe(5);
  });
});

describe('Wallet Idempotency & Negative Balance Guard', () => {
  it('prevents negative balance on debit', async () => {
    const mockClient = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [] }) // INSERT wallets
        .mockResolvedValueOnce({ rows: [{ balance: 1000, reserved: 0 }] }), // SELECT FOR UPDATE
    } as unknown as PoolClient;

    await expect(
      applyWalletEntry(
        {
          customerId: 'cust-1',
          type: 'debit',
          amount: 2000,
          source: 'delivery',
          reason: 'Test debit',
          idempotencyKey: 'delivery:1',
        },
        mockClient
      )
    ).rejects.toThrow('Insufficient available wallet balance');
  });

  it('returns applied: false on duplicate idempotency_key without updating wallet', async () => {
    const mockClient = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [] }) // INSERT wallets
        .mockResolvedValueOnce({ rows: [{ balance: 5000, reserved: 0 }] }) // SELECT FOR UPDATE
        .mockResolvedValueOnce({ rows: [] }), // INSERT wallet_ledger ON CONFLICT DO NOTHING
    } as unknown as PoolClient;

    const res = await applyWalletEntry(
      {
        customerId: 'cust-1',
        type: 'credit',
        amount: 1000,
        source: 'refund',
        reason: 'Duplicate refund',
        idempotencyKey: 'refund:order-1',
      },
      mockClient
    );

    expect(res).toMatchObject({ applied: false, balance: 5000, reserved: 0 });
    expect(mockClient.query).toHaveBeenCalledTimes(3);
  });
});

describe('Razorpay HMAC-SHA256 Verification', () => {
  it('verifies valid signature and rejects invalid signature', () => {
    const secret = 'test_secret';
    const payload = 'order_123|pay_456';
    const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyHmacSignature(payload, validSig, secret)).toBe(true);
    expect(verifyHmacSignature(payload, 'invalid_sig', secret)).toBe(false);
  });
});

describe('Offer Calculations (percent, flat, cap, minimum, recharge_bonus)', () => {
  it('calculates percent discount rounded down in paise and capped at max_discount_paise', () => {
    const res = calculateOfferImpact(
      {
        type: 'subscription_discount',
        discount_type: 'percent',
        value: 15,
        min_amount_paise: 10000,
        max_discount_paise: 5000,
      },
      25005
    );
    // 15% of 25005 = 3750.75 -> 3750
    expect(res).toEqual({ discountAmount: 3750, bonusAmount: 0 });

    const capped = calculateOfferImpact(
      {
        type: 'subscription_discount',
        discount_type: 'percent',
        value: 20,
        min_amount_paise: 10000,
        max_discount_paise: 5000,
      },
      50000
    );
    expect(capped).toEqual({ discountAmount: 5000, bonusAmount: 0 });
  });

  it('calculates flat discount and recharge_bonus', () => {
    const flat = calculateOfferImpact(
      {
        type: 'trial_price',
        discount_type: 'flat',
        value: 5000,
        min_amount_paise: 10000,
        max_discount_paise: null,
      },
      15000
    );
    expect(flat).toEqual({ discountAmount: 5000, bonusAmount: 0 });

    const bonus = calculateOfferImpact(
      {
        type: 'recharge_bonus',
        discount_type: 'flat',
        value: 5000,
        min_amount_paise: 50000,
        max_discount_paise: null,
      },
      50000
    );
    expect(bonus).toEqual({ discountAmount: 0, bonusAmount: 5000 });
  });

  it('throws when baseAmount is below min_amount_paise', () => {
    expect(() =>
      calculateOfferImpact(
        {
          type: 'subscription_discount',
          discount_type: 'flat',
          value: 2000,
          min_amount_paise: 10000,
          max_discount_paise: null,
        },
        5000
      )
    ).toThrow('Minimum amount');
  });

  it('rejects when per_customer_limit or total_limit is reached', async () => {
    const querySpy = vi
      .spyOn(db, 'query')
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'offer-1',
            code: 'LIMIT1',
            type: 'subscription_discount',
            discount_type: 'flat',
            value: 1000,
            min_amount_paise: 0,
            max_discount_paise: null,
            per_customer_limit: 1,
            total_limit: 10,
            active: true,
          },
        ],
      } as never)
      .mockResolvedValueOnce({ rows: [{ count: '1' }] } as never) // customer usage
      .mockResolvedValueOnce({ rows: [{ count: '1' }] } as never); // total usage

    await expect(evaluateOffer('LIMIT1', 'cust-1', 10000)).rejects.toThrow(
      'Offer usage limit reached for this customer'
    );
    querySpy.mockRestore();
  });
});

describe('Checkout 409 PRICE_CHANGED & Repeated Verify Credits Once', () => {
  it('throws 409 PRICE_CHANGED when expectedPayablePaise differs', async () => {
    const querySpy = vi
      .spyOn(db, 'query')
      .mockResolvedValueOnce({
        rows: [{ address: 'Indiranagar, Bengaluru', lat: 12.97, lng: 77.64 }],
      } as never) // user location
      .mockResolvedValueOnce({ rows: [{ value: '20:00' }] } as never) // cutoff setting
      .mockResolvedValueOnce({ rows: [] } as never) // listActiveOffers
      .mockResolvedValueOnce({ rows: [] } as never); // nudges

    await expect(
      createCheckoutOrder('cust-1', {
        lines: [{ type: 'recharge', amountPaise: 50000 }],
        expectedPayablePaise: 40000,
      })
    ).rejects.toMatchObject({ statusCode: 409, code: 'PRICE_CHANGED' });
    querySpy.mockRestore();
  });

  it('returns status paid and does not double-credit on repeated verify/settlePayment', async () => {
    const txSpy = vi.spyOn(db, 'withTransaction').mockImplementation(async (fn) => {
      const mockClient = {
        query: vi.fn().mockResolvedValueOnce({
          rows: [
            {
              id: 'tx-1',
              customer_id: 'cust-1',
              amount: 50000,
              status: 'paid',
              metadata: { walletCreditPaise: 50000 },
            },
          ],
        }),
      } as unknown as PoolClient;
      return fn(mockClient);
    });

    const res = await settlePayment('order_1', 'pay_1');
    expect(res).toEqual({ status: 'paid', walletCreditPaise: 50000, alreadyProcessed: true });
    txSpy.mockRestore();
  });
});
