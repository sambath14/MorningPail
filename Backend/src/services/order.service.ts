import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { getEffectiveFromIST } from './subscription.service';
import { applyWalletEntry } from './wallet.service';

export async function listCustomerOrders(customerId: string) {
  const res = await query(
    `SELECT * FROM one_time_orders WHERE customer_id = $1 ORDER BY created_at DESC`,
    [customerId]
  );
  return res.rows;
}

export async function cancelOneTimeOrder(customerId: string, orderId: string) {
  const { effectiveFrom, afterCutoff } = await getEffectiveFromIST();

  return withTransaction(async (client) => {
    const res = await client.query<{
      id: string;
      customer_id: string;
      delivery_date: string;
      total_amount: number;
      status: string;
    }>(
      `SELECT id, customer_id, delivery_date::text, total_amount, status
       FROM one_time_orders
       WHERE id = $1 FOR UPDATE`,
      [orderId]
    );

    const order = res.rows[0];
    if (!order || order.customer_id !== customerId) {
      throw new AppError('Order not found', 404);
    }
    if (order.status !== 'paid') {
      throw new AppError(`Cannot cancel order in status '${order.status}'`, 400);
    }
    if (order.delivery_date < effectiveFrom) {
      throw new AppError(
        afterCutoff
          ? `Cutoff passed; cannot cancel order scheduled for ${order.delivery_date}`
          : `Cannot cancel order scheduled for ${order.delivery_date}`,
        400
      );
    }

    await client.query(
      `UPDATE one_time_orders SET status = 'cancelled', updated_at = now() WHERE id = $1`,
      [orderId]
    );

    // Refund to wallet (never touch wallet on normal payment/delivery, only on refund)
    const walletResult = await applyWalletEntry(
      {
        customerId,
        type: 'credit',
        amount: order.total_amount,
        source: 'refund',
        reason: `Refund for cancelled one-time order ${orderId}`,
        idempotencyKey: `refund:${orderId}`,
      },
      client
    );

    return {
      orderId,
      status: 'cancelled',
      refundedAmount: order.total_amount,
      walletBalance: walletResult.balance,
    };
  });
}
