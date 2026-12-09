import { query, withTransaction } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { getISTDateString, getISTIsoString, getISTTimeString } from '../utils/istTime';
import { getSetting } from '../repositories/settings.repo';
import { applyWalletEntry } from './wallet.service';
import { isScheduledDeliveryDate, Frequency } from './subscription.service';
import { recordDeliveredStreak } from './streak.service';
import { createNotification } from './notification.service';
import { notifyCustomer } from './customer-notification.service';

export async function closeMissedDeliveries() {
  const today = getISTDateString();
  const nowHHMM = getISTTimeString();
  const lockoutHHMM = await getSetting('rider_lockout_ist', '07:00');
  const pastTodayLockout = nowHHMM >= lockoutHHMM;

  const pendingRes = await query<{
    id: string;
    customer_id: string;
    source_type: 'subscription' | 'one_time';
    one_time_order_id: string | null;
    amount: number;
  }>(
    `SELECT id, customer_id, source_type, one_time_order_id, amount
     FROM deliveries
     WHERE status = 'pending'
       AND (delivery_date < $1 OR ($2::boolean AND delivery_date = $1))`,
    [today, pastTodayLockout]
  );

  for (const d of pendingRes.rows) {
    await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE deliveries
         SET status = 'not_delivered', not_delivered_reason = 'missed delivery window'
         WHERE id = $1 AND status = 'pending'
         RETURNING id`,
        [d.id]
      );
      if (upd.rows.length === 0) return;

      if (d.source_type === 'one_time' && d.one_time_order_id) {
        await client.query(
          `UPDATE one_time_orders SET status = 'not_delivered', updated_at = now() WHERE id = $1`,
          [d.one_time_order_id]
        );
        await applyWalletEntry(
          {
            customerId: d.customer_id,
            type: 'credit',
            amount: d.amount,
            source: 'refund',
            reason: `Refund for missed delivery window on order ${d.one_time_order_id}`,
            idempotencyKey: `refund:${d.one_time_order_id}`,
          },
          client
        );
      }

      await client.query(
        `UPDATE customer_streaks SET current_streak = 0, updated_at = now() WHERE customer_id = $1`,
        [d.customer_id]
      );
    });

    await createNotification(
      d.customer_id,
      'Delivery Missed',
      'Your delivery missed the morning delivery window. No subscription charge was applied.',
      'delivery'
    ).catch(() => {});
  }

  return pendingRes.rows.length;
}

export async function getRiderRoute(riderId: string) {
  const today = getISTDateString();
  const lockoutTime = await getSetting('rider_lockout_ist', '07:00');

  // 1. Lazily create today's deliveries for active subscriptions assigned to this rider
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

  // 2. Lazily create today's deliveries for paid one-time orders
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

  // 3. Lazily convert past-lockout pending stops to not_delivered
  await closeMissedDeliveries();

  const routeRes = await query<{
    id: string;
    customer_id: string;
    source_type: 'subscription' | 'one_time';
    quantity: number;
    status: string;
    delivered_at: Date | null;
    not_delivered_reason: string | null;
    route_order: number;
    customer_route_order: number;
    customer_name: string;
    customer_phone: string | null;
    address: string | null;
    lat: number | null;
    lng: number | null;
    delivery_instructions: string | null;
    product_name: string | null;
    product_unit: string | null;
    order_items: Array<{ name: string; unit: string; quantity: number }> | null;
    proof_photo: string | null;
  }>(
    `SELECT d.id, d.customer_id, d.source_type, d.quantity, d.status, d.delivered_at, d.not_delivered_reason,
            d.route_order, u.route_order AS customer_route_order,
            u.name AS customer_name, u.phone AS customer_phone, u.address, u.lat, u.lng,
            u.delivery_instructions,
            p.name AS product_name, p.unit AS product_unit,
            o.items AS order_items,
            dp.photo_base64 AS proof_photo
     FROM deliveries d
     JOIN users u ON u.id = d.customer_id
     LEFT JOIN products p ON p.id = d.product_id
     LEFT JOIN one_time_orders o ON o.id = d.one_time_order_id
     LEFT JOIN delivery_proofs dp ON dp.delivery_id = d.id
     WHERE d.rider_id = $1 AND d.delivery_date = $2
     ORDER BY CASE WHEN d.route_order > 0 THEN d.route_order ELSE u.route_order END ASC, u.name ASC`,
    [riderId, today]
  );

  const customerIds = Array.from(new Set(routeRes.rows.map((r) => r.customer_id)));
  const bottleMap = new Map<string, { id: string; bottleCount: number; status: string }>();
  const pickupsRes = await query<{
    id: string;
    customer_id: string;
    bottle_count: number;
    notes: string | null;
    status: string;
    requested_at: Date;
    customer_name: string;
    customer_phone: string | null;
    customer_address: string | null;
    customer_route_order: number;
  }>(
    `SELECT br.id, br.customer_id, br.bottle_count, br.notes, br.status, br.requested_at,
            u.name AS customer_name, u.phone AS customer_phone, u.address AS customer_address,
            u.route_order AS customer_route_order
     FROM bottle_returns br
     JOIN users u ON u.id = br.customer_id
     WHERE br.status = 'pending'
       AND (u.assigned_rider_id = $1 OR br.customer_id = ANY($2::uuid[]))
     ORDER BY u.route_order ASC, br.requested_at DESC`,
    [riderId, customerIds.length > 0 ? customerIds : ['00000000-0000-0000-0000-000000000000']]
  );
  for (const br of pickupsRes.rows) {
    if (!bottleMap.has(br.customer_id)) {
      bottleMap.set(br.customer_id, { id: br.id, bottleCount: br.bottle_count, status: br.status });
    }
  }
  const pickedTodayRes = await query<{ total: number }>(
    `SELECT COALESCE(SUM(bottle_count), 0)::int AS total
     FROM bottle_returns
     WHERE rider_id = $1 AND status = 'picked_up' AND (picked_up_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date`,
    [riderId, today]
  );
  const pickedUpBottlesToday = Number(pickedTodayRes.rows[0]?.total ?? 0);
  const pickups = pickupsRes.rows.map((br, idx) => ({
    id: br.id,
    customerId: br.customer_id,
    customerName: br.customer_name,
    customerPhone: br.customer_phone ?? null,
    customerAddress: br.customer_address ?? null,
    stopSequence: br.customer_route_order > 0 ? br.customer_route_order : idx + 1,
    bottleCount: br.bottle_count,
    notes: br.notes ?? null,
    status: br.status,
    requestedAt: new Date(br.requested_at).toISOString(),
  }));

  const startTimeIst = await getSetting('rider_start_time_ist', '05:00');
  const loadMap = new Map<string, { productName: string; unit: string; totalQty: number; totalCount: number }>();

  const stops = routeRes.rows.map((r, idx) => {
    const items: Array<{
      productName: string;
      unit: string;
      qty: number;
      source: 'subscription' | 'one_time';
    }> = [];

    if (r.source_type === 'subscription' && r.product_name) {
      items.push({
        productName: r.product_name,
        unit: r.product_unit ?? '',
        qty: r.quantity,
        source: 'subscription',
      });
    } else if (r.source_type === 'one_time' && Array.isArray(r.order_items)) {
      for (const it of r.order_items) {
        items.push({
          productName: it.name,
          unit: it.unit,
          qty: it.quantity,
          source: 'one_time',
        });
      }
    }

    for (const it of items) {
      const key = `${it.productName}::${it.unit}`;
      const existing = loadMap.get(key) ?? {
        productName: it.productName,
        unit: it.unit,
        totalQty: 0,
        totalCount: 0,
      };
      existing.totalQty += it.qty;
      existing.totalCount += it.qty;
      loadMap.set(key, existing);
    }

    const seq = r.route_order > 0 ? r.route_order : idx + 1;
    const proofOfDeliveryUrl = r.proof_photo
      ? r.proof_photo.startsWith('data:')
        ? r.proof_photo
        : `data:image/jpeg;base64,${r.proof_photo}`
      : null;
    return {
      stopId: r.id,
      order: seq,
      stopSequence: seq,
      status: r.status,
      rawStatus: r.status,
      deliveredAt: r.delivered_at ? r.delivered_at.toISOString() : null,
      updatedAt: r.delivered_at ? r.delivered_at.toISOString() : null,
      notDeliveredReason: r.not_delivered_reason ?? null,
      reason: r.not_delivered_reason ?? null,
      notes: r.not_delivered_reason ?? r.delivery_instructions ?? null,
      proofOfDeliveryUrl,
      customer: {
        name: r.customer_name,
        phone: r.customer_phone ?? null,
        address: r.address ?? null,
        lat: r.lat ?? null,
        lng: r.lng ?? null,
        instructions: r.delivery_instructions ?? null,
      },
      pendingBottleReturn: bottleMap.get(r.customer_id) ?? null,
      items,
    };
  });

  const overallSummary = {
    total: stops.length,
    delivered: stops.filter((s) => s.status === 'delivered').length,
    notDelivered: stops.filter((s) => s.status === 'not_delivered' || s.status === 'skipped').length,
    pending: stops.filter((s) => s.status === 'pending').length,
    pendingBottlePickups: pickups.length,
    pickedUpBottlesToday,
  };

  const nowIstHHMM = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  const toMinutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const nowMin = toMinutes(nowIstHHMM);
  const startMin = toMinutes(startTimeIst);
  const lockMin = toMinutes(lockoutTime);
  const remainingMinutes = Math.max(0, lockMin - nowMin);

  return {
    date: today,
    startTimeIst,
    lockoutTime,
    deliveryWindow: {
      startTimeIst,
      lockoutTimeIst: lockoutTime,
      remainingMinutes,
      isBeforeStart: nowMin < startMin,
      isAfterLockout: nowMin > lockMin,
      serverTimeIst: getISTIsoString(),
    },
    overallSummary,
    serverTime: getISTIsoString(),
    loadSummary: Array.from(loadMap.values()),
    stops,
    pickups,
  };
}

export async function updateTodayRouteOrder(riderId: string, stopIds: string[]) {
  const today = getISTDateString();
  await withTransaction(async (client) => {
    for (let i = 0; i < stopIds.length; i++) {
      await client.query(
        `UPDATE deliveries
         SET route_order = $1
         WHERE id = $2 AND rider_id = $3 AND delivery_date = $4 AND status = 'pending'`,
        [i + 1, stopIds[i], riderId, today]
      );
    }
  });
  return { updatedCount: stopIds.length };
}

export interface SyncAction {
  clientActionId: string;
  deliveryId: string;
  status: 'delivered' | 'not_delivered';
  notDeliveredReason?: string;
  deviceTime: string;
  offsetMs?: number;
  gpsTime?: string;
  lat?: number;
  lng?: number;
  photoBase64?: string;
}

function validateProofPhoto(photoBase64: string) {
  const match = photoBase64.match(/^data:image\/(jpeg|jpg|png);base64,(.+)$/i);
  const rawBase64 = match ? match[2] : photoBase64;
  if (match && !['jpeg', 'jpg', 'png'].includes(match[1].toLowerCase())) {
    throw new AppError('Proof photo must be JPEG or PNG', 400, undefined, 'VALIDATION_ERROR');
  }
  const byteLen = Buffer.from(rawBase64, 'base64').length;
  if (byteLen > 1.5 * 1024 * 1024) {
    throw new AppError('Proof photo exceeds 1.5 MB limit', 413, undefined, 'PAYLOAD_TOO_LARGE');
  }
}

export async function syncRiderActions(riderId: string, actions: SyncAction[]) {
  const lockoutHHMM = await getSetting('rider_lockout_ist', '07:00');
  const results: {
    clientActionId: string;
    result: 'accepted' | 'duplicate' | 'rejected';
    reason: string | null;
    stopStatus: string | null;
  }[] = [];

  for (const action of actions) {
    try {
      const outcome = await withTransaction(async (client) => {
        const dupRes = await client.query<{ status: string }>(
          `SELECT status FROM deliveries WHERE client_action_id = $1`,
          [action.clientActionId]
        );
        if (dupRes.rows.length > 0) {
          return {
            clientActionId: action.clientActionId,
            result: 'duplicate' as const,
            reason: null,
            stopStatus: dupRes.rows[0].status,
          };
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
          not_delivered_reason: string | null;
        }>(
          `SELECT id, delivery_date::text, customer_id, rider_id, source_type, one_time_order_id, amount, status, not_delivered_reason
           FROM deliveries WHERE id = $1 FOR UPDATE`,
          [action.deliveryId]
        );

        const delivery = delivRes.rows[0];
        if (!delivery) {
          return {
            clientActionId: action.clientActionId,
            result: 'rejected' as const,
            reason: 'Delivery not found',
            stopStatus: null,
          };
        }
        if (delivery.rider_id !== riderId) {
          return {
            clientActionId: action.clientActionId,
            result: 'rejected' as const,
            reason: 'Stop reassigned or not owned by rider',
            stopStatus: delivery.status,
          };
        }
        if (delivery.status !== 'pending') {
          return {
            clientActionId: action.clientActionId,
            result: 'rejected' as const,
            reason:
              delivery.not_delivered_reason === 'missed delivery window'
                ? 'missed delivery window'
                : 'Delivery already finalized',
            stopStatus: delivery.status,
          };
        }

        if (action.status === 'delivered') {
          const deviceDate = new Date(action.deviceTime);
          const adjusted = new Date(deviceDate.getTime() + (action.offsetMs ?? 0));
          const deviceHHMM = getISTTimeString(adjusted);
          if (deviceHHMM >= lockoutHHMM) {
            return {
              clientActionId: action.clientActionId,
              result: 'rejected' as const,
              reason: 'missed delivery window',
              stopStatus: delivery.status,
            };
          }
          if (action.gpsTime) {
            const gpsHHMM = getISTTimeString(new Date(action.gpsTime));
            if (gpsHHMM >= lockoutHHMM) {
              return {
                clientActionId: action.clientActionId,
                result: 'rejected' as const,
                reason: 'missed delivery window',
                stopStatus: delivery.status,
              };
            }
          }
          if (!action.photoBase64) {
            throw new AppError('Proof photo is required for delivered', 400, undefined, 'VALIDATION_ERROR');
          }
          validateProofPhoto(action.photoBase64);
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

          await client.query(
            `UPDATE customer_streaks SET current_streak = 0, updated_at = now() WHERE customer_id = $1`,
            [delivery.customer_id]
          );
        }

        return {
          clientActionId: action.clientActionId,
          result: 'accepted' as const,
          reason: null,
          stopStatus: action.status,
          notification:
            action.status === 'delivered'
              ? {
                  customerId: delivery.customer_id,
                  deliveryId: delivery.id,
                  orderId: delivery.one_time_order_id,
                }
              : undefined,
        };
      });

      results.push(outcome);
      if (outcome.result === 'accepted' && outcome.notification) {
        await notifyCustomer(outcome.notification.customerId, {
          title: 'Delivery Completed',
          body: 'Your MorningPail order/delivery has been delivered.',
          type: 'delivery',
          data: {
            type: 'DELIVERY_COMPLETED',
            deliveryId: outcome.notification.deliveryId,
            ...(outcome.notification.orderId ? { orderId: outcome.notification.orderId } : {}),
          },
        });
      }
    } catch (err) {
      if (err instanceof AppError && (err.statusCode === 400 || err.statusCode === 413)) {
        throw err;
      }
      results.push({
        clientActionId: action.clientActionId,
        result: 'rejected',
        reason: err instanceof Error ? err.message : 'Unknown error',
        stopStatus: null,
      });
    }
  }

  return results;
}

export async function confirmBottlePickup(riderId: string, stopId: string) {
  const stopRes = await query<{ id: string; customer_id: string; rider_id: string }>(
    `SELECT id, customer_id, rider_id FROM deliveries WHERE id = $1`,
    [stopId]
  );
  if (stopRes.rows.length === 0) {
    throw new AppError('Stop not found', 404, 'NOT_FOUND');
  }
  const stop = stopRes.rows[0];
  if (stop.rider_id !== riderId) {
    throw new AppError('Stop is not assigned to this rider', 403, 'FORBIDDEN');
  }

  const updated = await query<{ id: string; bottle_count: number; status: string; picked_up_at: Date }>(
    `UPDATE bottle_returns
     SET status = 'picked_up', rider_id = $1, picked_up_at = now()
     WHERE customer_id = $2 AND status = 'pending'
     RETURNING id, bottle_count, status, picked_up_at`,
    [riderId, stop.customer_id]
  );

  return {
    pickedUpCount: updated.rows.length,
    returns: updated.rows.map((r) => ({
      id: r.id,
      bottleCount: r.bottle_count,
      status: r.status,
      pickedUpAt: new Date(r.picked_up_at).toISOString(),
    })),
  };
}

export async function confirmBottlePickupById(riderId: string, pickupId: string) {
  const existing = await query<{ id: string; customer_id: string; status: string }>(
    `SELECT id, customer_id, status FROM bottle_returns WHERE id = $1`,
    [pickupId]
  );
  if (existing.rows.length === 0) {
    throw new AppError('Bottle pickup request not found', 404, 'NOT_FOUND');
  }
  if (existing.rows[0].status !== 'pending') {
    throw new AppError('Bottle pickup request is already processed', 400, 'ALREADY_PROCESSED');
  }

  const updated = await query<{ id: string; customer_id: string; bottle_count: number; status: string; picked_up_at: Date }>(
    `UPDATE bottle_returns
     SET status = 'picked_up', rider_id = $1, picked_up_at = now()
     WHERE id = $2 AND status = 'pending'
     RETURNING id, customer_id, bottle_count, status, picked_up_at`,
    [riderId, pickupId]
  );
  const row = updated.rows[0];
  return {
    id: row.id,
    customerId: row.customer_id,
    bottleCount: row.bottle_count,
    status: row.status,
    pickedUpAt: new Date(row.picked_up_at).toISOString(),
  };
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function dateToISTHHMM(d: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export async function getRiderProgress(riderId: string) {
  const today = getISTDateString();
  const lockoutTimeIst = await getSetting('rider_lockout_ist', '10:00');
  const lockoutMin = timeToMinutes(lockoutTimeIst);
  const earlyThresholdMinutes = 15;

  const [daysRes, allRidersRes] = await Promise.all([
    query<{
      delivery_date: string;
      delivered_count: string;
      pending_count: string;
      not_delivered_count: string;
      total_stops: string;
      completed_at: Date | null;
    }>(
      `SELECT delivery_date::text,
              COUNT(*) FILTER (WHERE status = 'delivered') AS delivered_count,
              COUNT(*) FILTER (WHERE status = 'pending') AS pending_count,
              COUNT(*) FILTER (WHERE status IN ('not_delivered', 'skipped')) AS not_delivered_count,
              COUNT(*) AS total_stops,
              MAX(delivered_at) FILTER (WHERE status = 'delivered') AS completed_at
       FROM deliveries
       WHERE rider_id = $1 AND delivery_date <= $2
       GROUP BY delivery_date
       ORDER BY delivery_date DESC
       LIMIT 30`,
      [riderId, today]
    ),
    query<{
      rider_id: string;
      rider_name: string;
      delivery_date: string;
      pending_count: string;
      total_stops: string;
      completed_at: Date | null;
    }>(
      `SELECT d.rider_id, u.name AS rider_name, d.delivery_date::text,
              COUNT(*) FILTER (WHERE d.status = 'pending') AS pending_count,
              COUNT(*) AS total_stops,
              MAX(d.delivered_at) FILTER (WHERE d.status = 'delivered') AS completed_at
       FROM deliveries d
       JOIN users u ON u.id = d.rider_id
       WHERE u.role = 'rider' AND u.active = true AND d.delivery_date <= $1
       GROUP BY d.rider_id, u.name, d.delivery_date
       ORDER BY d.delivery_date DESC`,
      [today]
    ),
  ]);

  const milestones = daysRes.rows.map((r) => {
    const deliveredCount = Number(r.delivered_count);
    const pendingCount = Number(r.pending_count);
    const notDeliveredCount = Number(r.not_delivered_count);
    const totalStops = Number(r.total_stops);
    const completedAtIst = r.completed_at ? dateToISTHHMM(new Date(r.completed_at)) : null;
    const completedMin = completedAtIst ? timeToMinutes(completedAtIst) : null;
    const finishedEarly =
      pendingCount === 0 &&
      totalStops > 0 &&
      completedMin !== null &&
      lockoutMin - completedMin >= earlyThresholdMinutes;
    const milestoneLabel = finishedEarly
      ? 'Early Bird'
      : pendingCount === 0 && totalStops > 0
        ? 'Route Completed'
        : 'In Progress';

    return {
      date: r.delivery_date,
      deliveredCount,
      pendingCount,
      notDeliveredCount,
      totalStops,
      completedAtIst,
      finishedEarly,
      milestoneLabel,
      milestoneTitle: milestoneLabel,
    };
  });

  // Compute current & best streak from milestones (ordered newest -> oldest)
  let currentStreakDays = 0;
  for (const m of milestones) {
    if (m.pendingCount === 0 && m.totalStops > 0) {
      currentStreakDays += 1;
    } else if (m.date !== today) {
      break;
    }
  }
  let bestStreakDays = 0;
  let running = 0;
  for (const m of [...milestones].reverse()) {
    if (m.pendingCount === 0 && m.totalStops > 0) {
      running += 1;
      if (running > bestStreakDays) bestStreakDays = running;
    } else {
      running = 0;
    }
  }
  const earlyFinishesCount = milestones.filter((m) => m.finishedEarly).length;

  // Build early-finish leaderboard across riders
  const riderStatsMap = new Map<
    string,
    { riderId: string; riderName: string; earlyFinishesCount: number; completedDays: number; totalEarlyMinutes: number }
  >();
  for (const row of allRidersRes.rows) {
    const entry = riderStatsMap.get(row.rider_id) ?? {
      riderId: row.rider_id,
      riderName: row.rider_name,
      earlyFinishesCount: 0,
      completedDays: 0,
      totalEarlyMinutes: 0,
    };
    const pending = Number(row.pending_count);
    const total = Number(row.total_stops);
    if (pending === 0 && total > 0) {
      entry.completedDays += 1;
      if (row.completed_at) {
        const min = timeToMinutes(dateToISTHHMM(new Date(row.completed_at)));
        const diff = lockoutMin - min;
        if (diff >= earlyThresholdMinutes) {
          entry.earlyFinishesCount += 1;
          entry.totalEarlyMinutes += diff;
        }
      }
    }
    riderStatsMap.set(row.rider_id, entry);
  }

  const leaderboard = Array.from(riderStatsMap.values())
    .sort((a, b) => b.earlyFinishesCount - a.earlyFinishesCount || b.completedDays - a.completedDays)
    .map((entry, idx) => ({
      riderId: entry.riderId,
      riderName: entry.riderName,
      earlyFinishesCount: entry.earlyFinishesCount,
      currentStreakDays: entry.completedDays,
      avgMinutesBeforeLockout:
        entry.earlyFinishesCount > 0
          ? Math.round(entry.totalEarlyMinutes / entry.earlyFinishesCount)
          : 0,
      rank: idx + 1,
    }));

  const currentRiderRank = leaderboard.find((l) => l.riderId === riderId)?.rank ?? null;

  const streakSummary = {
    currentStreakDays,
    bestStreakDays,
    earlyFinishesCount,
    lockoutTimeIst,
    earlyThresholdMinutes,
  };

  return {
    milestones,
    streak: streakSummary,
    streaks: streakSummary,
    leaderboard,
    currentRiderRank,
  };
}

export async function getRiderProfile(riderId: string) {
  const res = await query<{
    id: string;
    role: string;
    name: string;
    phone: string;
    email: string | null;
    vehicle_number: string | null;
    zone: string | null;
    active: boolean;
    created_at: Date;
  }>(
    `SELECT id, role, name, phone, email, vehicle_number, zone, active, created_at
     FROM users WHERE id = $1 AND role = 'rider'`,
    [riderId]
  );
  if (res.rows.length === 0) {
    throw new AppError('Rider not found', 404, 'NOT_FOUND');
  }
  const u = res.rows[0];
  return {
    id: u.id,
    role: 'rider' as const,
    name: u.name,
    phone: u.phone,
    email: u.email,
    vehicleNumber: u.vehicle_number,
    zone: u.zone,
    active: u.active,
    createdAt: new Date(u.created_at).toISOString(),
  };
}

export async function updateRiderProfile(
  riderId: string,
  updates: { name?: string; email?: string | null; vehicleNumber?: string | null }
) {
  const fields: string[] = [];
  const params: unknown[] = [];

  if (updates.name !== undefined) {
    params.push(updates.name.trim());
    fields.push(`name = $${params.length}`);
  }
  if (updates.email !== undefined) {
    params.push(updates.email ? updates.email.trim() : null);
    fields.push(`email = $${params.length}`);
  }
  if (updates.vehicleNumber !== undefined) {
    params.push(updates.vehicleNumber ? updates.vehicleNumber.trim() : null);
    fields.push(`vehicle_number = $${params.length}`);
  }

  if (fields.length > 0) {
    params.push(riderId);
    await query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${params.length} AND role = 'rider'`,
      params
    );
  }

  return getRiderProfile(riderId);
}
