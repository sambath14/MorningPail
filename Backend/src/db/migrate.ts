import { pool } from '../config/db';

async function migrateCustomerFcmTokens() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customer_fcm_tokens (
      token TEXT PRIMARY KEY,
      customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      active BOOLEAN NOT NULL DEFAULT true,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    ALTER TABLE customer_fcm_tokens ADD COLUMN IF NOT EXISTS token TEXT;
    ALTER TABLE customer_fcm_tokens ADD COLUMN IF NOT EXISTS customer_id UUID;
    ALTER TABLE customer_fcm_tokens ADD COLUMN IF NOT EXISTS active BOOLEAN;
    ALTER TABLE customer_fcm_tokens ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

    UPDATE customer_fcm_tokens SET active = true WHERE active IS NULL;
    UPDATE customer_fcm_tokens SET updated_at = now() WHERE updated_at IS NULL;

    ALTER TABLE customer_fcm_tokens ALTER COLUMN token SET NOT NULL;
    ALTER TABLE customer_fcm_tokens ALTER COLUMN customer_id SET NOT NULL;
    ALTER TABLE customer_fcm_tokens ALTER COLUMN active SET DEFAULT true;
    ALTER TABLE customer_fcm_tokens ALTER COLUMN active SET NOT NULL;
    ALTER TABLE customer_fcm_tokens ALTER COLUMN updated_at SET DEFAULT now();
    ALTER TABLE customer_fcm_tokens ALTER COLUMN updated_at SET NOT NULL;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'customer_fcm_tokens_customer_id_fkey'
          AND conrelid = 'public.customer_fcm_tokens'::regclass
      ) THEN
        ALTER TABLE customer_fcm_tokens
          ADD CONSTRAINT customer_fcm_tokens_customer_id_fkey
          FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE;
      END IF;
    END;
    $$;

    DROP INDEX IF EXISTS customer_fcm_tokens_token_uidx;
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_index i
        JOIN pg_attribute a
          ON a.attrelid = i.indrelid
         AND a.attname = 'token'
        WHERE i.indrelid = 'public.customer_fcm_tokens'::regclass
          AND i.indisunique
          AND i.indisvalid
          AND i.indnatts = 1
          AND i.indkey[0] = a.attnum
      ) THEN
        CREATE UNIQUE INDEX customer_fcm_tokens_token_uidx
          ON customer_fcm_tokens (token);
      END IF;
    END;
    $$;

    CREATE INDEX IF NOT EXISTS customer_fcm_tokens_customer_active_idx
      ON customer_fcm_tokens (customer_id) WHERE active = true;
  `);
}

async function migrate() {
  console.log('Running idempotent migrations...');

  await migrateCustomerFcmTokens();

  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS delivery_instructions TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS location_confirmed BOOLEAN NOT NULL DEFAULT false;
    UPDATE users SET location_confirmed = true
      WHERE address IS NOT NULL AND lat IS NOT NULL AND lng IS NOT NULL AND location_confirmed = false;

    ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS route_order INTEGER NOT NULL DEFAULT 0;

    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'info';
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

    CREATE TABLE IF NOT EXISTS customer_notification_cooldowns (
      customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      notification_type TEXT NOT NULL,
      last_sent_at TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (customer_id, notification_type)
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('customer', 'rider')),
      type TEXT NOT NULL,
      text TEXT NOT NULL,
      photo_base64 TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS bottle_returns (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      bottle_count INTEGER NOT NULL CHECK (bottle_count >= 1),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'picked_up', 'cancelled')),
      rider_id UUID REFERENCES users(id),
      notes TEXT,
      requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      picked_up_at TIMESTAMPTZ
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS vehicle_number TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS zone TEXT;

    INSERT INTO settings (key, value) VALUES
      ('order_cutoff_ist', '20:00'),
      ('rider_lockout_ist', '10:00'),
      ('rider_start_time_ist', '05:00')
    ON CONFLICT (key) DO NOTHING;
  `);

  console.log('Migrations completed successfully');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
