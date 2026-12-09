import fs from 'fs';
import path from 'path';
import { pool } from '../config/db';

async function migrate() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schemaSql);

  // Idempotent wallet constraints & reconciliation
  await pool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallets_reserved_lte_balance') THEN
        ALTER TABLE wallets ADD CONSTRAINT wallets_reserved_lte_balance CHECK (reserved <= balance);
      END IF;
    END $$;
  `);

  const diffs = await pool.query<{ customer_id: string; balance: number; ledger_sum: string }>(`
    SELECT w.customer_id, w.balance,
           COALESCE(SUM(CASE WHEN wl.type = 'credit' THEN wl.amount ELSE -wl.amount END), 0) AS ledger_sum
    FROM wallets w
    LEFT JOIN wallet_ledger wl ON wl.customer_id = w.customer_id
    GROUP BY w.customer_id, w.balance
    HAVING w.balance <> COALESCE(SUM(CASE WHEN wl.type = 'credit' THEN wl.amount ELSE -wl.amount END), 0)
  `);

  for (const row of diffs.rows) {
    const ledgerSum = Number(row.ledger_sum);
    const diff = row.balance - ledgerSum;
    if (diff === 0) continue;
    const type = diff > 0 ? 'credit' : 'debit';
    const amount = Math.abs(diff);
    await pool.query(
      `INSERT INTO wallet_ledger (customer_id, type, amount, source, reason, idempotency_key, balance_after, created_at)
       VALUES (
         $1, $2, $3, 'reconcile', 'Reconcile opening balance', $4, $5,
         COALESCE((SELECT MIN(created_at) - interval '1 millisecond' FROM wallet_ledger WHERE customer_id = $1), now())
       )
       ON CONFLICT (idempotency_key) DO NOTHING`,
      [row.customer_id, type, amount, `reconcile:${row.customer_id}:${diff}`, diff]
    );
  }

  console.log(`Database migration applied successfully (reconciled ${diffs.rows.length} wallet(s)).`);
}

migrate()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(() => pool.end());
