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
       ('rider_lockout_ist', '07:00')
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

      const res = await client.query<{ id: string }>(
        `INSERT INTO users (role, name, phone, address, lat, lng, assigned_rider_id)
         VALUES ('customer', $1, $2, $3, $4, $5, $6)
         ON CONFLICT (phone, role) DO UPDATE SET assigned_rider_id = EXCLUDED.assigned_rider_id
         RETURNING id`,
        [name, phone, `${i * 10}, ${loc.area}, Bengaluru`, lat, lng, riderId]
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

    // 8. Active subscription + 7 days history for Customer 1 (active streak customer)
    const today = getISTDateString();
    const startDate = addDaysIST(today, -7);
    const endDate = addDaysIST(startDate, 29);

    const subRes = await client.query<{ id: string }>(
      `SELECT id FROM subscriptions WHERE customer_id = $1 LIMIT 1`,
      [customerIds[0]]
    );

    let subId: string;
    if (subRes.rows.length === 0) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO subscriptions (customer_id, product_id, quantity, frequency, plan_days, start_date, end_date, unit_price, total_deliveries, total_amount, status)
         VALUES ($1, $2, 1, 'daily', 30, $3, $4, 3200, 30, 96000, 'active')
         RETURNING id`,
        [customerIds[0], productIds[0], startDate, endDate]
      );
      subId = inserted.rows[0].id;
    } else {
      subId = subRes.rows[0].id;
    }

    for (let d = 7; d >= 1; d--) {
      const delivDate = addDaysIST(today, -d);
      await client.query(
        `INSERT INTO deliveries (delivery_date, customer_id, rider_id, source_type, subscription_id, product_id, quantity, amount, status, delivered_at)
         VALUES ($1, $2, $3, 'subscription', $4, $5, 1, 3200, 'delivered', $6::timestamptz)
         ON CONFLICT (delivery_date, source_type, subscription_id) DO NOTHING`,
        [delivDate, customerIds[0], riderIds[0], subId, productIds[0], `${delivDate}T06:45:00+05:30`]
      );
    }

    const existingBottles = await client.query<{ count: string }>(`SELECT COUNT(*) AS count FROM bottle_returns`);
    if (Number(existingBottles.rows[0].count) === 0 && customerIds.length > 0) {
      await client.query(
        `INSERT INTO bottle_returns (customer_id, bottle_count, notes, status)
         VALUES ($1, 2, 'Left at front door', 'pending')`,
        [customerIds[0]]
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
