import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { getISTDateString, getISTTimeString } from '../utils/istTime';
import { getSetting } from '../repositories/settings.repo';
import { applyWalletEntry } from './wallet.service';
import { isScheduledDeliveryDate, Frequency } from './subscription.service';
import { recordDeliveredStreak } from './streak.service';

export async function getRiderRoute(riderId: string) {
  const today = getISTDateString();

  // Lazily create today's deliveries for active subscriptions assigned to this rider
  const subsRes = await query<{
    id: string;
    customer_id: string;
    product_id: string;
    quantity: number;
    unit_price: number;
    frequency: Frequency;
    start_date: string;
    end_date: string;
    status: string;
    pause_start: string | null;
    pause_end: string | null;
  }>(
    `SELECT s.id, s.customer_id, s.product_id, s.quantity, s.unit_price, s.frequency,
            s.start_date::text, s.end_date::text, s.status, s.pause_start::text, s.pause_end::text
     FROM subscriptions s
     JOIN users u ON u.id = s.customer_id
     WHERE u.assigned_rider_id = $1
       AND s.status IN ('active', 'paused')
       AND s.start_date <= $2
       AND s.end_date >= $2`,
    [riderId, today]
  );

  for (const sub of subsRes.rows) {
    if (!isScheduledDeliveryDate(sub.start_date, today, sub.frequency)) continue;
    if (sub.status === 'paused' && sub.pause_start && sub.pause_end) {
      if (today >= sub.pause_start && today <= sub.pause_end) continue;
    }

    const skipRes = await query(
      `SELECT 1 FROM subscription_skips WHERE subscription_id = $1 AND skip_date = $2`,
      [sub.id, today]
    );
    if (skipRes.rows.length > 0) continue;

    await query(
      `INSERT INTO deliveries (delivery_date, customer_id, rider_id, source_type, subscription_id, product_id, quantity, amount, status)
       VALUES ($1, $2, $3, 'subscription', $4, $5, $6, $7, 'pending')
       ON CONFLICT (delivery_date, source_type, subscription_id) DO NOTHING`,
      [today, sub.customer_id, riderId, sub.id, sub.product_id, sub.quantity, sub.quantity * sub.unit_price]
    );
  }

  // Lazily create today's deliveries for paid one-time orders
  const ordersRes = await query<{
    id: string;
    customer_id: string;
    total_amount: number;
  }>(
    `SELECT o.id, o.customer_id, o.total_amount
     FROM one_time_orders o
     JOIN users u ON u.id = o.customer_id
     WHERE u.assigned_rider_id = $1
       AND o.status = 'paid'
       AND o.delivery_date = $2`,
    [riderId, today]
  );

  for (const order of ordersRes.rows) {
    await query(
      `INSERT INTO deliveries (delivery_date, customer_id, rider_id, source_type, one_time_order_id, quantity, amount, status)
       VALUES ($1, $2, $3, 'one_time', $4, 1, $5, 'pending')
       ON CONFLICT (delivery_date, source_type, one_time_order_id) DO NOTHING`,
      [today, order.customer_id, riderId, order.id, order.total_amount]
    );
  }

  const routeRes = await query(
    `SELECT d.*, u.name AS customer_name, u.phone AS customer_phone, u.address, u.lat, u.lng,
            p.name AS product_name, p.unit AS product_unit
     FROM deliveries d
     JOIN users u ON u.id = d.customer_id
     LEFT JOIN products p ON p.id = d.product_id
     WHERE d.rider_id = $1 AND d.delivery_date = $2
     ORDER BY u.name ASC`,
    [riderId, today]
  );

  return routeRes.rows;
}

export interface SyncAction {
  clientActionId: string;
  deliveryId: string;
  status: 'delivered' | 'not_delivered';
  notDeliveredReason?: string;
  deviceTime: string; // ISO string
  offsetMinutes?: number;
  gpsTime?: string; // ISO string
  lat?: number;
  lng?: number;
  photoBase64?: string;
}

export async function syncRiderActions(riderId: string, actions: SyncAction[]) {
  const lockoutHHMM = await getSetting('rider_lockout_ist', '07:00');
  const results: { clientActionId: string; status: string; reason?: string }[] = [];

  for (const action of actions) {
    try {
      const outcome = await withTransaction(async (client) => {
        // Dedupe clientActionId
        const dupRes = await client.query(
          `SELECT 1 FROM deliveries WHERE client_action_id = $1`,
          [action.clientActionId]
        );
        if (dupRes.rows.length > 0) {
          return { clientActionId: action.clientActionId, status: 'duplicate' };
        }

        const delivRes = await client.query<{
          id: string;
          delivery_date: string;
          customer_id: string;
          rider_id: string | null;
          source_type: 'subscription' | 'one_time';
          one_time_order_id: string | null;
          amount: number;
          status: string;
        }>(
          `SELECT id, delivery_date::text, customer_id, rider_id, source_type, one_time_order_id, amount, status
           FROM deliveries WHERE id = $1 FOR UPDATE`,
          [action.deliveryId]
        );

        const delivery = delivRes.rows[0];
        if (!delivery) {
          return { clientActionId: action.clientActionId, status: 'rejected', reason: 'Delivery not found' };
        }
        if (delivery.rider_id !== riderId) {
          return { clientActionId: action.clientActionId, status: 'rejected', reason: 'Stop reassigned or not owned by rider' };
        }
        if (delivery.status !== 'pending') {
          return { clientActionId: action.clientActionId, status: 'rejected', reason: 'Delivery already finalized' };
        }

        // Check lockout for Delivered
        if (action.status === 'delivered') {
          const deviceDate = new Date(action.deviceTime);
          const adjusted = new Date(deviceDate.getTime() + (action.offsetMinutes ?? 0) * 60000);
          const deviceHHMM = getISTTimeString(adjusted);
          if (deviceHHMM >= lockoutHHMM) {
            return { clientActionId: action.clientActionId, status: 'rejected', reason: 'Past rider lockout time' };
          }
          if (action.gpsTime) {
            const gpsHHMM = getISTTimeString(new Date(action.gpsTime));
            if (gpsHHMM >= lockoutHHMM) {
              return { clientActionId: action.clientActionId, status: 'rejected', reason: 'GPS fix time past lockout' };
            }
          }
          if (action.photoBase64 && action.photoBase64.length > 1_600_000) {
            throw new AppError('Proof photo exceeds 1.5MB limit', 400);
          }
        }

        await client.query(
          `UPDATE deliveries
           SET status = $1, not_delivered_reason = $2, delivered_at = $3, client_action_id = $4
           WHERE id = $5`,
          [
            action.status,
            action.notDeliveredReason ?? null,
            action.status === 'delivered' ? new Date() : null,
            action.clientActionId,
            delivery.id,
          ]
        );

        if (action.status === 'delivered') {
          if (delivery.source_type === 'subscription' && delivery.amount > 0) {
            await applyWalletEntry(
              {
                customerId: delivery.customer_id,
                type: 'debit',
                amount: delivery.amount,
                source: 'delivery',
                reason: `Subscription delivery ${delivery.id}`,
                idempotencyKey: `delivery:${delivery.id}`,
              },
              client
            );
          } else if (delivery.source_type === 'one_time' && delivery.one_time_order_id) {
            await client.query(
              `UPDATE one_time_orders SET status = 'delivered', updated_at = now() WHERE id = $1`,
              [delivery.one_time_order_id]
            );
          }

          if (action.photoBase64) {
            await client.query(
              `INSERT INTO delivery_proofs (delivery_id, rider_id, photo_base64, lat, lng, gps_time)
               VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (delivery_id) DO NOTHING`,
              [
                delivery.id,
                riderId,
                action.photoBase64,
                action.lat ?? null,
                action.lng ?? null,
                action.gpsTime ? new Date(action.gpsTime) : null,
              ]
            );
          }

          await recordDeliveredStreak(delivery.customer_id, delivery.delivery_date, client);
        } else {
          // not_delivered
          if (delivery.source_type === 'one_time' && delivery.one_time_order_id) {
            await client.query(
              `UPDATE one_time_orders SET status = 'not_delivered', updated_at = now() WHERE id = $1`,
              [delivery.one_time_order_id]
            );
            await applyWalletEntry(
              {
                customerId: delivery.customer_id,
                type: 'credit',
                amount: delivery.amount,
                source: 'refund',
                reason: `Refund for missed one-time order ${delivery.one_time_order_id}`,
                idempotencyKey: `refund:${delivery.one_time_order_id}`,
              },
              client
            );
          }

          // Missed delivery breaks streak
          await client.query(
            `UPDATE customer_streaks SET current_streak = 0, updated_at = now() WHERE customer_id = $1`,
            [delivery.customer_id]
          );
        }

        return { clientActionId: action.clientActionId, status: 'applied' };
      });

      results.push(outcome);
    } catch (err) {
      results.push({
        clientActionId: action.clientActionId,
        status: 'error',
        reason: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  return results;
}
