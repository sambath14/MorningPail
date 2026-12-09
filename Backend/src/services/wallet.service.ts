import { PoolClient } from 'pg';
import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { addDaysIST, getISTDateString } from '../utils/istTime';
import { isScheduledDeliveryDate, Frequency } from './subscription.service';

export interface WalletEntryParams {
  customerId: string;
  type: 'credit' | 'debit';
  amount: number;
  source: string;
  reason: string;
  idempotencyKey: string;
  checkAvailableForDebit?: boolean;
}

/**
 * Single transactional function to credit or debit a customer's wallet.
 * Uses idempotency_key UNIQUE constraint so duplicate calls never double-credit or double-debit.
 */
export async function applyWalletEntry(
  params: WalletEntryParams,
  externalClient?: PoolClient
): Promise<{
  applied: boolean;
  balance: number;
  reserved: number;
  balancePaise: number;
  reservedPaise: number;
  availablePaise: number;
}> {
  const run = async (client: PoolClient) => {
    if (!Number.isInteger(params.amount) || params.amount <= 0) {
      throw new AppError('Wallet amount must be a positive integer in paise', 400);
    }

    await client.query(
      `INSERT INTO wallets (customer_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT DO NOTHING`,
      [params.customerId]
    );

    const walletRes = await client.query<{ balance: number; reserved: number }>(
      `SELECT balance, reserved FROM wallets WHERE customer_id = $1 FOR UPDATE`,
      [params.customerId]
    );
    const wallet = walletRes.rows[0];

    const newBalance =
      params.type === 'credit' ? wallet.balance + params.amount : wallet.balance - params.amount;

    if (params.type === 'debit') {
      if (params.checkAvailableForDebit) {
        const available = wallet.balance - wallet.reserved;
        if (available < params.amount) {
          throw new AppError('Insufficient available wallet balance', 400);
        }
      } else if (newBalance < 0) {
        throw new AppError('Insufficient wallet balance', 400);
      }
    }

    const ledgerRes = await client.query(
      `INSERT INTO wallet_ledger (customer_id, type, amount, source, reason, idempotency_key, balance_after)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [
        params.customerId,
        params.type,
        params.amount,
        params.source,
        params.reason,
        params.idempotencyKey,
        newBalance,
      ]
    );

    if (ledgerRes.rows.length === 0) {
      return {
        applied: false,
        balance: wallet.balance,
        reserved: wallet.reserved,
        balancePaise: wallet.balance,
        reservedPaise: wallet.reserved,
        availablePaise: wallet.balance - wallet.reserved,
      };
    }

    await client.query(
      `UPDATE wallets SET balance = $1, updated_at = now() WHERE customer_id = $2`,
      [newBalance, params.customerId]
    );

    return {
      applied: true,
      balance: newBalance,
      reserved: wallet.reserved,
      balancePaise: newBalance,
      reservedPaise: wallet.reserved,
      availablePaise: newBalance - wallet.reserved,
    };
  };

  if (externalClient) {
    return run(externalClient);
  }
  return withTransaction(run);
}

async function computeLowBalance(customerId: string, availablePaise: number) {
  const subsRes = await query<{
    id: string;
    quantity: number;
    unit_price: number;
    frequency: Frequency;
    start_date: string;
    end_date: string;
  }>(
    `SELECT id, quantity, unit_price, frequency, start_date::text, end_date::text
     FROM subscriptions
     WHERE customer_id = $1 AND status = 'active'`,
    [customerId]
  );

  if (subsRes.rows.length === 0) {
    return { isLow: false, coveredDays: 30, suggestedAmountPaise: 0 };
  }

  const today = getISTDateString();
  const skipsRes = await query<{ subscription_id: string; skip_date: string }>(
    `SELECT ss.subscription_id, ss.skip_date::text
     FROM subscription_skips ss
     JOIN subscriptions s ON s.id = ss.subscription_id
     WHERE s.customer_id = $1 AND ss.skip_date >= $2`,
    [customerId, today]
  );
  const skipSet = new Set(skipsRes.rows.map((r) => `${r.subscription_id}:${r.skip_date}`));

  let remaining = availablePaise;
  let coveredDays = 0;
  let sevenDayCost = 0;

  for (let i = 1; i <= 14; i++) {
    const d = addDaysIST(today, i);
    let dayCost = 0;
    for (const s of subsRes.rows) {
      if (d < s.start_date || d > s.end_date) continue;
      if (skipSet.has(`${s.id}:${d}`)) continue;
      if (isScheduledDeliveryDate(s.start_date, d, s.frequency)) {
        dayCost += s.quantity * s.unit_price;
      }
    }
    if (i <= 7) sevenDayCost += dayCost;
    if (dayCost > 0) {
      if (remaining >= dayCost) {
        remaining -= dayCost;
        coveredDays++;
      } else {
        break;
      }
    } else {
      coveredDays++;
    }
  }

  const isLow = coveredDays <= 2;
  const suggestedAmountPaise = isLow ? Math.max(10000, sevenDayCost - availablePaise) : 0;
  return { isLow, coveredDays, suggestedAmountPaise };
}

export async function getWallet(customerId: string) {
  await query(
    `INSERT INTO wallets (customer_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT DO NOTHING`,
    [customerId]
  );
  const res = await query<{ balance: number; reserved: number; updated_at: Date }>(
    `SELECT balance, reserved, updated_at FROM wallets WHERE customer_id = $1`,
    [customerId]
  );
  const w = res.rows[0];
  const availablePaise = w.balance - w.reserved;
  const lowBalance = await computeLowBalance(customerId, availablePaise);

  return {
    balancePaise: w.balance,
    reservedPaise: w.reserved,
    availablePaise,
    updatedAt: w.updated_at.toISOString(),
    lowBalance,
  };
}

export async function getWalletLedger(customerId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const [rowsRes, countRes] = await Promise.all([
    query<{
      id: string;
      type: 'credit' | 'debit';
      amount: number;
      source: string;
      reason: string;
      balance_after: number;
      created_at: Date;
    }>(
      `SELECT id, type, amount, source, reason, balance_after, created_at
       FROM wallet_ledger WHERE customer_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [customerId, limit, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM wallet_ledger WHERE customer_id = $1`,
      [customerId]
    ),
  ]);
  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      type: r.type,
      amountPaise: r.amount,
      source: r.source,
      reason: r.reason,
      balanceAfterPaise: r.balance_after,
      createdAt: r.created_at.toISOString(),
    })),
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}
