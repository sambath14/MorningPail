import { query } from '../config/db';

export async function getAllSettings(): Promise<Record<string, string>> {
  const res = await query<{ key: string; value: string }>(`SELECT key, value FROM settings`);
  const map: Record<string, string> = {
    order_cutoff_ist: '20:00',
    rider_lockout_ist: '07:00',
  };
  for (const row of res.rows) {
    map[row.key] = row.value;
  }
  return map;
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  const res = await query<{ value: string }>(`SELECT value FROM settings WHERE key = $1`, [key]);
  return res.rows[0]?.value ?? fallback;
}

export async function upsertSetting(key: string, value: string): Promise<void> {
  await query(
    `INSERT INTO settings (key, value, updated_at)
     VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, value]
  );
}
