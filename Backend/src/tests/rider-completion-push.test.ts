import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  withTransaction: vi.fn(),
  getSetting: vi.fn(),
  applyWalletEntry: vi.fn(),
  recordDeliveredStreak: vi.fn(),
  notifyCustomer: vi.fn(),
}));

vi.mock('../config/db', () => ({
  query: mocks.query,
  withTransaction: mocks.withTransaction,
}));
vi.mock('../repositories/settings.repo', () => ({ getSetting: mocks.getSetting }));
vi.mock('../services/wallet.service', () => ({ applyWalletEntry: mocks.applyWalletEntry }));
vi.mock('../services/streak.service', () => ({
  recordDeliveredStreak: mocks.recordDeliveredStreak,
}));
vi.mock('../services/subscription.service', () => ({
  isScheduledDeliveryDate: vi.fn(),
}));
vi.mock('../services/customer-notification.service', () => ({
  notifyCustomer: mocks.notifyCustomer,
}));

import { syncRiderActions } from '../services/rider.service';

describe('rider delivery completion push', () => {
  const actionIds = new Map<string, string>();
  const completedDelivery = {
    id: 'delivery-1',
    delivery_date: '2026-12-09',
    customer_id: 'customer-1',
    rider_id: 'rider-1',
    source_type: 'subscription' as const,
    one_time_order_id: null,
    amount: 0,
    status: 'pending',
    not_delivered_reason: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    actionIds.clear();
    completedDelivery.status = 'pending';
    mocks.getSetting.mockResolvedValue('07:00');
    mocks.notifyCustomer.mockResolvedValue(undefined);

    const client = {
      query: vi.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.includes('SELECT status FROM deliveries WHERE client_action_id')) {
          const knownDelivery = actionIds.get(String(params[0]));
          return {
            rows: knownDelivery
              ? [{ status: completedDelivery.status }]
              : [],
          };
        }
        if (sql.includes('FROM deliveries WHERE id = $1 FOR UPDATE')) {
          return { rows: [{ ...completedDelivery }] };
        }
        if (sql.includes('UPDATE deliveries')) {
          completedDelivery.status = String(params[0]);
          actionIds.set(String(params[3]), 'delivery-1');
          return { rows: [], rowCount: 1 };
        }
        return { rows: [], rowCount: 1 };
      }),
    };
    mocks.withTransaction.mockImplementation(async (callback) => callback(client));
  });

  it('notifies once after a successful completion and ignores idempotent retries', async () => {
    const action = {
      clientActionId: 'action-1',
      deliveryId: 'delivery-1',
      status: 'delivered' as const,
      photoBase64: 'eA==',
      deviceTime: '2026-12-09T01:00:00.000Z',
      offsetMs: 0,
    };

    const first = await syncRiderActions('rider-1', [action]);
    const retry = await syncRiderActions('rider-1', [action]);

    expect(first[0].result).toBe('accepted');
    expect(retry[0].result).toBe('duplicate');
    expect(mocks.notifyCustomer).toHaveBeenCalledOnce();
    expect(mocks.notifyCustomer).toHaveBeenCalledWith('customer-1', {
      title: 'Delivery Completed',
      body: 'Your MorningPail order/delivery has been delivered.',
      type: 'delivery',
      data: {
        type: 'DELIVERY_COMPLETED',
        deliveryId: 'delivery-1',
      },
    });
  });
});
