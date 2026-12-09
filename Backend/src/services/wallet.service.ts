import { PoolClient } from 'pg';
import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';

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
  entry: Record<string, unknown> | null;
}> {
  const run = async (client: PoolClient) => {
    if (!Number.isInteger(params.amount) || params.amount <= 0) {
      throw new AppError('Wallet amount must be a positive integer in paise', 400);
    }

    // Ensure wallet row exists
    await client.query(
      `INSERT INTO wallets (customer_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT DO NOTHING`,
      [params.customerId]
    );

    // Lock wallet row
    const walletRes = await client.query<{ balance: number; reserved: number }>(
      `SELECT balance, reserved FROM wallets WHERE customer_id = $1 FOR UPDATE`,
      [params.customerId]
    );
    const wallet = walletRes.rows[0];

    const newBalance =
      params.type === 'credit' ? wallet.balance + params.amount : wallet.balance - params.amount;

    if (params.type === 'debit') {
      const available = wallet.balance - wallet.reserved;
      if (available < params.amount || newBalance < 0) {
        throw new AppError('Insufficient available wallet balance', 400);
      }
    }

    // Idempotent ledger insert
    const ledgerRes = await client.query<{
      id: string;
      type: string;
      source: string;
      reason: string;
      amount: number;
      balance_after: number;
      created_at: Date;
    }>(
      `INSERT INTO wallet_ledger (customer_id, type, amount, source, reason, idempotency_key, balance_after)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id, type, source, reason, amount, balance_after, created_at`,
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
        entry: null,
      };
    }

    await client.query(
      `UPDATE wallets SET balance = $1, updated_at = now() WHERE customer_id = $2`,
      [newBalance, params.customerId]
    );

    const row = ledgerRes.rows[0];
    return {
      applied: true,
      balance: newBalance,
      reserved: wallet.reserved,
      balancePaise: newBalance,
      reservedPaise: wallet.reserved,
      availablePaise: newBalance - wallet.reserved,
      entry: {
        id: row.id,
        type: row.type,
        source: row.source,
        reason: row.reason,
        amountPaise: Number(row.amount),
        balanceAfterPaise: Number(row.balance_after),
        adminName: null,
        createdAt: new Date(row.created_at).toISOString(),
      },
    };
  };

  if (externalClient) {
    return run(externalClient);
  }
  return withTransaction(run);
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
  return {
    balance: w.balance,
    reserved: w.reserved,
    available: w.balance - w.reserved,
    updated_at: w.updated_at,
  };
}

export async function getWalletLedger(customerId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const [rowsRes, countRes] = await Promise.all([
    query(
      `SELECT * FROM wallet_ledger WHERE customer_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [customerId, limit, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM wallet_ledger WHERE customer_id = $1`,
      [customerId]
    ),
  ]);
  return {
    items: rowsRes.rows,
    total: Number(countRes.rows[0].count),
    page,
    limit,
  };
}
