import { withTransaction } from '../config/db';
import { getISTDateString } from '../utils/istTime';

export async function runDailyTickJob() {
  const today = getISTDateString();

  return withTransaction(async (client) => {
    const claimRes = await client.query<{ id: string }>(
      `INSERT INTO job_runs (job, run_date, status)
       VALUES ('daily_tick', $1, 'started')
       ON CONFLICT (job, run_date) DO NOTHING
       RETURNING id`,
      [today]
    );

    if (claimRes.rows.length === 0) {
      return { ran: false, message: `daily_tick already ran for ${today}` };
    }

    const jobId = claimRes.rows[0].id;

    // 1. Mark expired subscriptions as completed
    const completedRes = await client.query(
      `UPDATE subscriptions
       SET status = 'completed', updated_at = now()
       WHERE status IN ('active', 'paused') AND end_date < $1`,
      [today]
    );

    // 2. Resume paused subscriptions whose pause_end < today
    const resumedRes = await client.query(
      `UPDATE subscriptions
       SET status = 'active', pause_start = NULL, pause_end = NULL, updated_at = now()
       WHERE status = 'paused' AND pause_end < $1`,
      [today]
    );

    await client.query(`UPDATE job_runs SET status = 'completed' WHERE id = $1`, [jobId]);

    return {
      ran: true,
      date: today,
      completedSubscriptions: completedRes.rowCount ?? 0,
      resumedSubscriptions: resumedRes.rowCount ?? 0,
    };
  });
}
