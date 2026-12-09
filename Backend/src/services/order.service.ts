import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { getEffectiveFromIST } from './subscription.service';
import { applyWalletEntry } from './wallet.service';

interface OneTimeOrderRow {
  id: string;
  delivery_date: string;
  items: Array<{
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    unitPrice?: number;
    unitPricePaise?: number;
  }>;
  total_amount: number;
  status: string;
  created_at: Date;
}

export async function listCustomerOrders(customerId: string) {
  const [ordersRes, subsRes] = await Promise.all([
    query<OneTimeOrderRow>(
      `SELECT id, delivery_date::text, items, total_amount, status, created_at
       FROM one_time_orders WHERE customer_id = $1 ORDER BY created_at DESC`,
      [customerId]
    ),
    query<{
      id: string;
      product_id: string;
      product_name: string;
      unit: string;
      quantity: number;
      unit_price: number;
      total_amount: number;
      status: string;
      start_date: string;
      created_at: Date;
    }>(
      `SELECT s.id, s.product_id, p.name AS product_name, p.unit, s.quantity,
              s.unit_price, s.total_amount, s.status, s.start_date::text, s.created_at
       FROM subscriptions s
       JOIN products p ON p.id = s.product_id
       WHERE s.customer_id = $1 AND s.status IN ('active', 'paused', 'completed', 'cancelled')
       ORDER BY s.created_at DESC`,
      [customerId]
    ),
  ]);

  const oneTimeList = ordersRes.rows.map((o) => {
    const mappedStatus =
      o.status === 'delivered'
        ? 'delivered'
        : o.status === 'cancelled'
          ? 'cancelled'
          : 'upcoming';
    return {
      id: o.id,
      orderNumber: `ORD-${o.id.slice(0, 8).toUpperCase()}`,
      deliveryDate: o.delivery_date,
      isSubscription: false,
      subscriptionId: null as string | null,
      items: (o.items ?? []).map((it) => ({
        productId: it.productId,
        productName: it.name,
        name: it.name,
        unit: it.unit,
        quantity: it.quantity,
        pricePaise: it.unitPricePaise ?? it.unitPrice ?? 0,
        unitPricePaise: it.unitPricePaise ?? it.unitPrice ?? 0,
      })),
      totalAmountPaise: o.total_amount,
      status: mappedStatus,
      createdAt: new Date(o.created_at).toISOString(),
    };
  });

  const subList = subsRes.rows.map((s) => ({
    id: s.id,
    orderNumber: `SUB-${s.id.slice(0, 8).toUpperCase()}`,
    deliveryDate: s.start_date,
    isSubscription: true,
    subscriptionId: s.id,
    items: [
      {
        productId: s.product_id,
        productName: s.product_name,
        name: s.product_name,
        unit: s.unit,
        quantity: s.quantity,
        pricePaise: s.unit_price,
        unitPricePaise: s.unit_price,
      },
    ],
    totalAmountPaise: s.total_amount,
    status: s.status === 'cancelled' ? 'cancelled' : 'subscription',
    createdAt: new Date(s.created_at).toISOString(),
  }));

  return [...oneTimeList, ...subList].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
      refundedAmountPaise: order.total_amount,
      walletBalancePaise: walletResult.balancePaise,
    };
  });
}
