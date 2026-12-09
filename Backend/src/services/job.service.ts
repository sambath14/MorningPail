import { query, withTransaction } from '../config/db';
import { getISTDateString } from '../utils/istTime';
import { closeMissedDeliveries } from './rider.service';
import { notifyCustomer } from './customer-notification.service';

type ActiveSubscriptionCostRow = {
  customer_id: string;
  wallet_balance: number | null;
  quantity: number;
  unit_price: number;
  frequency: 'daily' | 'alternate' | 'weekdays';
};

const frequencyDailyFactor: Record<ActiveSubscriptionCostRow['frequency'], number> = {
  daily: 1,
  alternate: 1 / 2,
  weekdays: 5 / 7,
};

export async function runLowWalletBalanceNotifications() {
  const today = getISTDateString();
  const subscriptionsRes = await query<ActiveSubscriptionCostRow>(
    `SELECT s.customer_id, w.balance AS wallet_balance, s.quantity, s.unit_price, s.frequency
     FROM subscriptions s
     JOIN users u ON u.id = s.customer_id AND u.active = true AND u.role = 'customer'
     LEFT JOIN wallets w ON w.customer_id = s.customer_id
     WHERE s.status = 'active' AND s.start_date <= $1 AND s.end_date >= $1`,
    [today]
  );

  const customerCosts = new Map<string, { balance: number; dailyCost: number }>();
  for (const subscription of subscriptionsRes.rows) {
    const customer = customerCosts.get(subscription.customer_id) ?? {
      balance: subscription.wallet_balance ?? 0,
      dailyCost: 0,
    };
    customer.dailyCost +=
      subscription.quantity *
      subscription.unit_price *
      frequencyDailyFactor[subscription.frequency];
    customerCosts.set(subscription.customer_id, customer);
  }

  let notifiedCustomers = 0;
  for (const [customerId, customer] of customerCosts) {
    const dailyCostPaise = Math.ceil(customer.dailyCost);
    if (dailyCostPaise <= 0 || customer.balance >= dailyCostPaise * 2) continue;

    const claimRes = await query<{ customer_id: string }>(
      `INSERT INTO customer_notification_cooldowns (customer_id, notification_type, last_sent_at)
       VALUES ($1, 'LOW_WALLET_BALANCE', now())
       ON CONFLICT (customer_id, notification_type) DO UPDATE
         SET last_sent_at = now()
         WHERE customer_notification_cooldowns.last_sent_at <= now() - interval '24 hours'
       RETURNING customer_id`,
      [customerId]
    );
    if (claimRes.rows.length === 0) continue;

    await notifyCustomer(customerId, {
      title: 'Low Wallet Balance',
      body: 'Your wallet balance covers less than 2 days of your subscription. Please recharge to avoid delivery interruption.',
      type: 'wallet',
      data: { type: 'LOW_WALLET_BALANCE' },
    });
    notifiedCustomers += 1;
  }

  return notifiedCustomers;
}

export async function runDailyTickJob() {
  const today = getISTDateString();

  const missedClosed = await closeMissedDeliveries();
  const lowWalletNotifications = await runLowWalletBalanceNotifications();

  return withTransaction(async (client) => {
    const claimRes = await client.query<{ id: string }>(
      `INSERT INTO job_runs (job, run_date, status)
       VALUES ('daily_tick', $1, 'started')
       ON CONFLICT (job, run_date) DO NOTHING
       RETURNING id`,
      [today]
    );

    if (claimRes.rows.length === 0) {
      return {
        ran: false,
        missedClosed,
        lowWalletNotifications,
        message: `daily_tick already ran for ${today}`,
      };
    }

    const jobId = claimRes.rows[0].id;

    const completedRes = await client.query(
      `UPDATE subscriptions
       SET status = 'completed', updated_at = now()
       WHERE status IN ('active', 'paused') AND end_date < $1`,
      [today]
    );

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
      missedClosed,
      lowWalletNotifications,
      completedSubscriptions: completedRes.rowCount ?? 0,
      resumedSubscriptions: resumedRes.rowCount ?? 0,
    };
  });
}
