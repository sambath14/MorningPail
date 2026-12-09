import { PoolClient } from 'pg';
import { query } from '../config/db';
import { applyWalletEntry } from './wallet.service';

export async function getCustomerStreak(customerId: string) {
  const [streakRes, milestonesRes] = await Promise.all([
    query<{
      current_streak: number;
      longest_streak: number;
      last_delivered_date: string | null;
    }>(
      `SELECT current_streak, longest_streak, last_delivered_date::text
       FROM customer_streaks WHERE customer_id = $1`,
      [customerId]
    ),
    query<{ days: number; title: string; bonus_paise: number }>(
      `SELECT days, title, bonus_paise FROM streak_milestones ORDER BY days ASC`
    ),
  ]);

  const streak = streakRes.rows[0] ?? {
    current_streak: 0,
    longest_streak: 0,
    last_delivered_date: null,
  };

  return {
    current: streak.current_streak,
    longest: streak.longest_streak,
    lastDeliveredDate: streak.last_delivered_date ?? null,
    milestones: milestonesRes.rows.map((m) => ({
      days: m.days,
      title: m.title,
      bonusPaise: m.bonus_paise,
    })),
  };
}

/**
 * Updates consecutive delivered days streak.
 * Skips/vacations freeze (don't break) the streak; only missed/not_delivered breaks it.
 */
export async function recordDeliveredStreak(
  customerId: string,
  deliveryDate: string,
  client: PoolClient
) {
  await client.query(
    `INSERT INTO customer_streaks (customer_id, current_streak, longest_streak)
     VALUES ($1, 0, 0) ON CONFLICT DO NOTHING`,
    [customerId]
  );

  const res = await client.query<{
    current_streak: number;
    longest_streak: number;
    last_delivered_date: string | null;
  }>(
    `SELECT current_streak, longest_streak, last_delivered_date::text
     FROM customer_streaks WHERE customer_id = $1 FOR UPDATE`,
    [customerId]
  );
  const row = res.rows[0];

  if (row.last_delivered_date === deliveryDate) {
    return; // Already counted today
  }

  const nextStreak = row.current_streak + 1;
  const nextLongest = Math.max(row.longest_streak, nextStreak);

  await client.query(
    `UPDATE customer_streaks
     SET current_streak = $1, longest_streak = $2, last_delivered_date = $3, updated_at = now()
     WHERE customer_id = $4`,
    [nextStreak, nextLongest, deliveryDate, customerId]
  );

  // Check milestone bonus (7, 30, 90)
  const milestoneRes = await client.query<{ days: number; title: string; bonus_paise: number }>(
    `SELECT days, title, bonus_paise FROM streak_milestones WHERE days = $1`,
    [nextStreak]
  );
  const milestone = milestoneRes.rows[0];
  if (milestone && milestone.bonus_paise > 0) {
    await applyWalletEntry(
      {
        customerId,
        type: 'credit',
        amount: milestone.bonus_paise,
        source: 'bonus',
        reason: `Streak milestone: ${milestone.title}`,
        idempotencyKey: `milestone:${milestone.days}:${customerId}`,
      },
      client
    );
  }
}
