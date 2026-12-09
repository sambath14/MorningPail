import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';

const mocks = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  notifyCustomer: vi.fn(),
}));

vi.mock('../config/db', () => ({
  query: vi.fn(),
  withTransaction: mocks.withTransaction,
}));
vi.mock('../config/env', () => ({
  env: { razorpayKeyId: '', razorpayKeySecret: '' },
}));
vi.mock('../services/wallet.service', () => ({ applyWalletEntry: vi.fn() }));
vi.mock('../services/customer-notification.service', () => ({
  notifyCustomer: mocks.notifyCustomer,
}));

import { markPaymentFailed, settlePayment } from '../services/checkout.service';

describe('checkout payment push notifications', () => {
  let committed: boolean;
  let transactionStatus: string;

  beforeEach(() => {
    vi.clearAllMocks();
    committed = false;
    transactionStatus = 'created';
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes('FROM payment_transactions')) {
          return {
            rows: [{
              id: 'transaction-1',
              customer_id: 'customer-1',
              amount: 12500,
              status: transactionStatus,
              metadata: { walletCreditPaise: 0 },
            }],
          };
        }
        return { rows: [], rowCount: 1 };
      }),
    } as unknown as PoolClient;

    mocks.withTransaction.mockImplementation(async (callback: (client: PoolClient) => unknown) => {
      const result = await callback(client);
      committed = true;
      return result;
    });
    mocks.notifyCustomer.mockImplementation(async () => {
      expect(committed).toBe(true);
    });
  });

  it('sends one success notification after settlement commits', async () => {
    await expect(settlePayment('order-1', 'payment-1')).resolves.toMatchObject({
      status: 'paid',
      alreadyProcessed: false,
    });

    expect(mocks.notifyCustomer).toHaveBeenCalledOnce();
    expect(mocks.notifyCustomer).toHaveBeenCalledWith('customer-1', {
      title: 'Payment Successful',
      body: 'Your payment was successful. Your wallet has been updated.',
      type: 'payment',
      data: {
        type: 'PAYMENT_SUCCESS',
        orderId: 'order-1',
        paymentId: 'payment-1',
      },
    });
  });

  it('does not send another success notification for an already-paid transaction', async () => {
    transactionStatus = 'paid';

    await settlePayment('order-1', 'payment-1');

    expect(mocks.notifyCustomer).not.toHaveBeenCalled();
  });

  it('sends one failure notification after the failed status commits', async () => {
    await expect(
      markPaymentFailed('order-1', 'payment-1', 'declined', 'CARD_DECLINED')
    ).resolves.toEqual({ status: 'failed', alreadyProcessed: false });

    expect(mocks.notifyCustomer).toHaveBeenCalledOnce();
    expect(mocks.notifyCustomer).toHaveBeenCalledWith('customer-1', {
      title: 'Payment Failed',
      body: 'Your payment could not be completed. Please try again or choose another payment method.',
      type: 'payment',
      data: {
        type: 'PAYMENT_FAILED',
        orderId: 'order-1',
        paymentId: 'payment-1',
      },
    });
  });

  it('does not send duplicate failure notifications on retries', async () => {
    transactionStatus = 'failed';

    await markPaymentFailed('order-1', 'payment-1', 'declined', 'CARD_DECLINED');

    expect(mocks.notifyCustomer).not.toHaveBeenCalled();
  });

  it('keeps the payment response successful if notification delivery rejects', async () => {
    mocks.notifyCustomer.mockRejectedValueOnce(new Error('FCM unavailable'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(settlePayment('order-1', 'payment-1')).resolves.toMatchObject({
      status: 'paid',
      alreadyProcessed: false,
    });

    expect(error).toHaveBeenCalledWith(
      'Failed to send payment success notification.',
      expect.any(Error)
    );
    error.mockRestore();
  });
});
