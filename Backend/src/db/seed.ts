import bcrypt from 'bcrypt';
import { pool, withTransaction } from '../config/db';
import { env } from '../config/env';
import { addDaysIST, getISTDateString } from '../utils/istTime';

async function seed() {
  await withTransaction(async (client) => {
    // 1. Settings
    await client.query(
      `INSERT INTO settings (key, value) VALUES
       ('order_cutoff_ist', '20:00'),
       ('rider_lockout_ist', '10:00'),
       ('rider_start_time_ist', '05:00')
       ON CONFLICT (key) DO NOTHING`
    );

    // 2. Admin
    const adminHash = await bcrypt.hash(env.adminPassword, 10);
    await client.query(
      `INSERT INTO users (role, name, email, password_hash)
       VALUES ('admin', 'MorningPail Admin', $1, $2)
       ON CONFLICT (email, role) DO NOTHING`,
      [env.adminEmail, adminHash]
    );

    // 3. Riders
    const riders = [
      { name: 'Ramesh Kumar', phone: '9800000001' },
      { name: 'Suresh Babu', phone: '9800000002' },
    ];
    const riderIds: string[] = [];
    for (const r of riders) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (role, name, phone)
         VALUES ('rider', $1, $2)
         ON CONFLICT (phone, role) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [r.name, r.phone]
      );
      riderIds.push(res.rows[0].id);
    }

    // 4. Products (6 products)
    const products = [
      {
        name: 'Farm Fresh Cow Milk',
        unit: '500ml',
        price: 3200,
        allow_subscription: true,
        allow_one_time: true,
        category: 'Milk',
        is_featured: true,
      },
      {
        name: 'A2 Buffalo Milk',
        unit: '500ml',
        price: 4500,
        allow_subscription: true,
        allow_one_time: true,
        category: 'Milk',
        is_featured: true,
      },
      {
        name: 'Fresh Set Curd',
        unit: '400g',
        price: 4000,
        allow_subscription: true,
        allow_one_time: true,
        category: 'Dairy',
        is_featured: false,
      },
      {
        name: 'Malai Paneer',
        unit: '200g',
        price: 9500,
        allow_subscription: false,
        allow_one_time: true,
        category: 'Dairy',
        is_featured: true,
      },
      {
        name: 'Tender Coconut Water',
        unit: '300ml',
        price: 5500,
        allow_subscription: true,
        allow_one_time: true,
        category: 'Beverages',
        is_featured: false,
      },
      {
        name: 'Bilona Desi Ghee',
        unit: '250ml',
        price: 38000,
        allow_subscription: false,
        allow_one_time: true,
        category: 'Ghee',
        is_featured: false,
      },
    ];

    const productIds: string[] = [];
    for (const p of products) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO products (name, unit, price, allow_subscription, allow_one_time, category, is_featured)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (name) DO UPDATE SET price = EXCLUDED.price
         RETURNING id`,
        [p.name, p.unit, p.price, p.allow_subscription, p.allow_one_time, p.category, p.is_featured]
      );
      productIds.push(res.rows[0].id);
    }

    // 5. 20 Customers in Bengaluru with coordinates
    const areas = [
      { area: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
      { area: 'Koramangala', lat: 12.9352, lng: 77.6245 },
      { area: 'HSR Layout', lat: 12.9121, lng: 77.6446 },
      { area: 'Jayanagar', lat: 12.9308, lng: 77.5838 },
      { area: 'Whitefield', lat: 12.9698, lng: 77.7500 },
    ];

    const customerIds: string[] = [];
    for (let i = 1; i <= 20; i++) {
      const phone = `99000000${String(i).padStart(2, '0')}`;
      const loc = areas[(i - 1) % areas.length];
      const riderId = i <= 10 ? riderIds[0] : riderIds[1];
      const lat = loc.lat + (i * 0.0005);
      const lng = loc.lng + (i * 0.0005);
      const name = i === 1 ? 'Ananya Streak' : i === 20 ? 'Vikram New' : `Customer ${i}`;
      const routeOrder = ((i - 1) % 10) + 1;

      const res = await client.query<{ id: string }>(
        `INSERT INTO users (role, name, phone, address, lat, lng, assigned_rider_id, route_order)
         VALUES ('customer', $1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (phone, role) DO UPDATE
           SET assigned_rider_id = EXCLUDED.assigned_rider_id,
               route_order = EXCLUDED.route_order
         RETURNING id`,
        [name, phone, `${i * 10}, ${loc.area}, Bengaluru`, lat, lng, riderId, routeOrder]
      );
      const cid = res.rows[0].id;
      customerIds.push(cid);

      await client.query(
        `INSERT INTO wallets (customer_id, balance, reserved)
         VALUES ($1, $2, 0)
         ON CONFLICT (customer_id) DO NOTHING`,
        [cid, i === 20 ? 0 : 50000]
      );
    }

    // 6. Offers
    await client.query(
      `INSERT INTO offers (code, title, description, type, discount_type, value, min_amount_paise, max_discount_paise, per_customer_limit)
       VALUES
       ('WELCOME10', '10% Off First Order', 'Get 10% off up to Rs 50', 'subscription_discount', 'percent', 10, 10000, 5000, 1),
       ('RECHARGE50', 'Rs 50 Recharge Bonus', 'Get Rs 50 bonus on Rs 500+ topup', 'recharge_bonus', 'flat', 5000, 50000, 5000, 2),
       ('TRIAL7', 'Rs 50 Off 7-Day Trial', 'Flat Rs 50 off on 7-day plan', 'trial_price', 'flat', 5000, 15000, 5000, 1)
       ON CONFLICT (code) DO NOTHING`
    );

    // 7. Streak milestones
    await client.query(
      `INSERT INTO streak_milestones (days, title, bonus_paise)
       VALUES
       (7, '7-Day Morning Streak', 2000),
       (30, '30-Day Dairy Champion', 10000),
       (90, '90-Day Legend', 30000)
       ON CONFLICT (days) DO NOTHING`
    );

    // 8. Active subscriptions across customers 1..18 + 7 days history + today's routes (2 riders × 10 stops)
    const today = getISTDateString();
    const startDate = addDaysIST(today, -7);
    const endDate = addDaysIST(startDate, 29);

    const subProductIndices = [0, 1, 2, 4]; // subscription-enabled products
    const frequencies = ['daily', 'alternate', 'weekdays'] as const;
    const samplePodBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const seededSubs: Array<{
      subId: string;
      customerId: string;
      riderId: string;
      productId: string;
      price: number;
      quantity: number;
      routeOrder: number;
    }> = [];

    for (let idx = 0; idx < 18; idx++) {
      const cid = customerIds[idx];
      const riderId = idx < 10 ? riderIds[0] : riderIds[1];
      const routeOrder = (idx % 10) + 1;
      const prodIdx = subProductIndices[idx % subProductIndices.length];
      const prod = products[prodIdx];
      const productId = productIds[prodIdx];
      const freq = idx === 0 ? 'daily' : frequencies[idx % frequencies.length];
      const qty = idx % 4 === 0 ? 2 : 1;

      const subRes = await client.query<{ id: string; product_id: string; quantity: number; unit_price: number }>(
        `SELECT id, product_id, quantity, unit_price FROM subscriptions WHERE customer_id = $1 LIMIT 1`,
        [cid]
      );

      let subId: string;
      let usedProductId = productId;
      let usedQty = qty;
      let usedPrice = prod.price;

      if (subRes.rows.length === 0) {
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO subscriptions (customer_id, product_id, quantity, frequency, plan_days, start_date, end_date, unit_price, total_deliveries, total_amount, status)
           VALUES ($1, $2, $3, $4, 30, $5, $6, $7, 30, $8, 'active')
           RETURNING id`,
          [cid, productId, qty, freq, startDate, endDate, prod.price, prod.price * qty * 30]
        );
        subId = inserted.rows[0].id;
      } else {
        subId = subRes.rows[0].id;
        usedProductId = subRes.rows[0].product_id;
        usedQty = subRes.rows[0].quantity;
        usedPrice = subRes.rows[0].unit_price;
      }

      seededSubs.push({
        subId,
        customerId: cid,
        riderId,
        productId: usedProductId,
        price: usedPrice,
        quantity: usedQty,
        routeOrder,
      });
    }

    // 7 days of delivery history (today - 7 through today - 1 in IST)
    for (let d = 7; d >= 1; d--) {
      const delivDate = addDaysIST(today, -d);
      for (let idx = 0; idx < seededSubs.length; idx++) {
        const s = seededSubs[idx];
        const isNotDelivered = idx > 0 && (idx + d) % 9 === 0;
        const status = isNotDelivered ? 'not_delivered' : 'delivered';
        const reason = isNotDelivered
          ? idx % 2 === 0
            ? 'Customer out of town'
            : 'Gate locked'
          : null;
        const mins = String(10 + ((idx % 10) * 4)).padStart(2, '0');
        const deliveredAt = isNotDelivered ? null : `${delivDate}T06:${mins}:00+05:30`;

        const ins = await client.query<{ id: string }>(
          `INSERT INTO deliveries (delivery_date, customer_id, rider_id, source_type, subscription_id, product_id, quantity, amount, status, not_delivered_reason, delivered_at, route_order)
           VALUES ($1, $2, $3, 'subscription', $4, $5, $6, $7, $8, $9, $10::timestamptz, $11)
           ON CONFLICT (delivery_date, source_type, subscription_id) DO NOTHING
           RETURNING id`,
          [
            delivDate,
            s.customerId,
            s.riderId,
            s.subId,
            s.productId,
            s.quantity,
            s.price * s.quantity,
            status,
            reason,
            deliveredAt,
            s.routeOrder,
          ]
        );

        if (!isNotDelivered && idx % 3 === 0 && ins.rows.length > 0) {
          await client.query(
            `INSERT INTO delivery_proofs (delivery_id, rider_id, photo_base64)
             VALUES ($1, $2, $3)
             ON CONFLICT (delivery_id) DO NOTHING`,
            [ins.rows[0].id, s.riderId, samplePodBase64]
          );
        }
      }
    }

    // Today's routes for both riders (subscription stops 1..18)
    for (const s of seededSubs) {
      const status =
        s.routeOrder <= 3
          ? 'delivered'
          : s.routeOrder === 4
            ? 'not_delivered'
            : 'pending';
      const reason = status === 'not_delivered' ? 'Gate locked' : null;
      const mins = String(15 + s.routeOrder * 5).padStart(2, '0');
      const deliveredAt = status === 'delivered' ? `${today}T06:${mins}:00+05:30` : null;

      const ins = await client.query<{ id: string }>(
        `INSERT INTO deliveries (delivery_date, customer_id, rider_id, source_type, subscription_id, product_id, quantity, amount, status, not_delivered_reason, delivered_at, route_order)
         VALUES ($1, $2, $3, 'subscription', $4, $5, $6, $7, $8, $9, $10::timestamptz, $11)
         ON CONFLICT (delivery_date, source_type, subscription_id) DO NOTHING
         RETURNING id`,
        [
          today,
          s.customerId,
          s.riderId,
          s.subId,
          s.productId,
          s.quantity,
          s.price * s.quantity,
          status,
          reason,
          deliveredAt,
          s.routeOrder,
        ]
      );

      if (status === 'delivered' && ins.rows.length > 0) {
        await client.query(
          `INSERT INTO delivery_proofs (delivery_id, rider_id, photo_base64)
           VALUES ($1, $2, $3)
           ON CONFLICT (delivery_id) DO NOTHING`,
          [ins.rows[0].id, s.riderId, samplePodBase64]
        );
      }
    }

    // Today's one-time orders & stops for customers 19 and 20 (Rider 2 stops 9 and 10; NO future orders)
    for (let idx = 18; idx < 20; idx++) {
      const cid = customerIds[idx];
      const routeOrder = (idx % 10) + 1;
      const prod = products[3]; // Malai Paneer 200g
      const productId = productIds[3];

      const existingOrder = await client.query<{ id: string }>(
        `SELECT id FROM one_time_orders WHERE customer_id = $1 AND delivery_date = $2 LIMIT 1`,
        [cid, today]
      );
      let orderId: string;
      if (existingOrder.rows.length === 0) {
        const orderIns = await client.query<{ id: string }>(
          `INSERT INTO one_time_orders (customer_id, delivery_date, items, total_amount, status)
           VALUES ($1, $2, $3::jsonb, $4, 'paid')
           RETURNING id`,
          [
            cid,
            today,
            JSON.stringify([
              {
                productId,
                name: prod.name,
                unit: prod.unit,
                quantity: 1,
                unitPricePaise: prod.price,
              },
            ]),
            prod.price,
          ]
        );
        orderId = orderIns.rows[0].id;
      } else {
        orderId = existingOrder.rows[0].id;
      }

      await client.query(
        `INSERT INTO deliveries (delivery_date, customer_id, rider_id, source_type, one_time_order_id, quantity, amount, status, route_order)
         VALUES ($1, $2, $3, 'one_time', $4, 1, $5, 'pending', $6)
         ON CONFLICT (delivery_date, source_type, one_time_order_id) DO NOTHING`,
        [today, cid, riderIds[1], orderId, prod.price, routeOrder]
      );
    }

    const existingBottles = await client.query<{ count: string }>(`SELECT COUNT(*) AS count FROM bottle_returns`);
    if (Number(existingBottles.rows[0].count) < 3 && customerIds.length >= 11) {
      await client.query(
        `INSERT INTO bottle_returns (customer_id, bottle_count, notes, status)
         VALUES
         ($1, 2, 'Left at front door', 'pending'),
         ($2, 3, 'Near security desk', 'pending')`,
        [customerIds[0], customerIds[10]]
      );
      await client.query(
        `INSERT INTO bottle_returns (customer_id, bottle_count, notes, status, rider_id, picked_up_at)
         VALUES ($1, 2, 'Collected on morning route', 'picked_up', $2, now())`,
        [customerIds[1], riderIds[0]]
      );
    }

    const yesterday = addDaysIST(today, -1);
    await client.query(
      `INSERT INTO customer_streaks (customer_id, current_streak, longest_streak, last_delivered_date)
       VALUES ($1, 7, 7, $2)
       ON CONFLICT (customer_id) DO NOTHING`,
      [customerIds[0], yesterday]
    );

    const existingComplaints = await client.query<{ count: string }>(`SELECT COUNT(*) AS count FROM complaints`);
    if (Number(existingComplaints.rows[0].count) === 0 && customerIds.length >= 3 && riderIds.length >= 2) {
      const seedComplaints = [
        [customerIds[0], 'customer', 'missing_item', 'Milk pouch was missing from today morning delivery.', 'open', null, null],
        [customerIds[1], 'customer', 'quality', 'Curd seal looked slightly loose on arrival.', 'open', null, null],
        [customerIds[2], 'customer', 'late_delivery', 'Delivery arrived after 7:30 AM.', 'resolved', 'Credited Rs 30 to wallet for inconvenience.', 3000],
        [riderIds[0], 'rider', 'gate_locked', 'Building gate was locked at 6:15 AM, no response on call.', 'open', null, null],
        [riderIds[1], 'rider', 'address_issue', 'Pin location is 200m away from actual apartment block.', 'open', null, null],
      ] as const;

      for (const [userId, role, type, text, status, adminMsg, refund] of seedComplaints) {
        await client.query(
          `INSERT INTO complaints (user_id, role, type, text, status, admin_message, refund_amount_paise, resolved_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $5 = 'resolved' THEN now() ELSE NULL END)`,
          [userId, role, type, text, status, adminMsg, refund]
        );
      }
    }
  });

  console.log('Seed completed successfully');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
