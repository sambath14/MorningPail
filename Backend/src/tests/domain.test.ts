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
import { verifyHmacSignature } from '../services/checkout.service';
import { applyWalletEntry } from '../services/wallet.service';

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
    ).rejects.toThrow('Insufficient wallet balance');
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

    expect(res).toEqual({ applied: false, balance: 5000, reserved: 0 });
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
