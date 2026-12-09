import { pool } from '../src/config/db';

async function verifyWallet() {
  let failed = false;

  // (a) Every wallet balance equals signed sum of its ledger
  const mismatchRes = await pool.query(`
    SELECT w.customer_id, w.balance,
           COALESCE(SUM(CASE WHEN wl.type = 'credit' THEN wl.amount ELSE -wl.amount END), 0) AS ledger_sum
    FROM wallets w
    LEFT JOIN wallet_ledger wl ON wl.customer_id = w.customer_id
    GROUP BY w.customer_id, w.balance
    HAVING w.balance <> COALESCE(SUM(CASE WHEN wl.type = 'credit' THEN wl.amount ELSE -wl.amount END), 0)
  `);
  if (mismatchRes.rows.length > 0) {
    failed = true;
    console.error('Wallet balance != ledger sum:', mismatchRes.rows);
  }

  // (b) No duplicate idempotency keys
  const dupRes = await pool.query(`
    SELECT idempotency_key, COUNT(*) AS cnt
    FROM wallet_ledger
    GROUP BY idempotency_key
    HAVING COUNT(*) > 1
  `);
  if (dupRes.rows.length > 0) {
    failed = true;
    console.error('Duplicate idempotency_keys:', dupRes.rows);
  }

  // (c) Each ledger balance_after equals running total per customer
  const runningRes = await pool.query(`
    WITH running AS (
      SELECT id, customer_id, balance_after,
             SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END)
               OVER (PARTITION BY customer_id ORDER BY created_at ASC, id ASC) AS expected_after
      FROM wallet_ledger
    )
    SELECT * FROM running WHERE balance_after <> expected_after
  `);
  if (runningRes.rows.length > 0) {
    failed = true;
    console.error('Ledger balance_after mismatch:', runningRes.rows);
  }

  if (failed) {
    process.exitCode = 1;
  } else {
    console.log('verify:wallet PASSED (all wallet balances, idempotency keys, and running totals match).');
  }
}

verifyWallet()
  .catch((err) => {
    console.error('verify:wallet error:', err);
    process.exit(1);
  })
  .finally(() => pool.end());
