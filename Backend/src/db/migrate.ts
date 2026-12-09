import { pool } from '../config/db';

async function migrate() {
  console.log('Running idempotent migrations...');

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
  `);

  console.log('Migrations completed successfully');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
