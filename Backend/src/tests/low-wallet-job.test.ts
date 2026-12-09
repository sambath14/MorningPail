import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  withTransaction: vi.fn(),
  closeMissedDeliveries: vi.fn(),
  notifyCustomer: vi.fn(),
}));

vi.mock('../config/db', () => ({
  query: mocks.query,
  withTransaction: mocks.withTransaction,
}));
vi.mock('../utils/istTime', () => ({ getISTDateString: () => '2026-12-09' }));
vi.mock('../services/rider.service', () => ({
  closeMissedDeliveries: mocks.closeMissedDeliveries,
}));
vi.mock('../services/customer-notification.service', () => ({
  notifyCustomer: mocks.notifyCustomer,
}));

import { runLowWalletBalanceNotifications } from '../services/job.service';

describe('low-wallet cron notifications', () => {
  const claimed = new Set<string>();

  beforeEach(() => {
    vi.clearAllMocks();
    claimed.clear();
    mocks.notifyCustomer.mockResolvedValue(undefined);
    mocks.query.mockImplementation(async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM subscriptions s')) {
        return {
          rows: [
            {
              customer_id: 'below-threshold',
              wallet_balance: 199,
              quantity: 1,
              unit_price: 100,
              frequency: 'daily',
            },
            {
              customer_id: 'at-threshold',
              wallet_balance: 200,
              quantity: 1,
              unit_price: 100,
              frequency: 'daily',
            },
            {
              customer_id: 'weekday-below',
              wallet_balance: 143,
              quantity: 1,
              unit_price: 100,
              frequency: 'weekdays',
            },
          ],
        };
      }
      const customerId = String(params[0]);
      if (claimed.has(customerId)) return { rows: [] };
      claimed.add(customerId);
      return { rows: [{ customer_id: customerId }] };
    });
  });

  it('notifies customers below two days of active-subscription cost and honors the 24-hour claim', async () => {
    const firstRun = await runLowWalletBalanceNotifications();
    const secondRun = await runLowWalletBalanceNotifications();

    expect(firstRun).toBe(2);
    expect(secondRun).toBe(0);
    expect(mocks.notifyCustomer).toHaveBeenCalledTimes(2);
    expect(mocks.notifyCustomer).toHaveBeenCalledWith(
      'below-threshold',
      expect.objectContaining({
        title: 'Low Wallet Balance',
        data: { type: 'LOW_WALLET_BALANCE' },
      })
    );
    expect(mocks.notifyCustomer).toHaveBeenCalledWith(
      'weekday-below',
      expect.objectContaining({ data: { type: 'LOW_WALLET_BALANCE' } })
    );

    const subscriptionQuery = mocks.query.mock.calls.find(([sql]) =>
      String(sql).includes('FROM subscriptions s')
    )?.[0] as string;
    expect(subscriptionQuery).toContain("s.status = 'active'");
    expect(subscriptionQuery).toContain('u.active = true');
    expect(subscriptionQuery).toContain('s.start_date <= $1 AND s.end_date >= $1');

    const cooldownQuery = mocks.query.mock.calls.find(([sql]) =>
      String(sql).includes('customer_notification_cooldowns')
    )?.[0] as string;
    expect(cooldownQuery).toContain("interval '24 hours'");
  });
});
