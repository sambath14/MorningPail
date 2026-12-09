import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { pool } from '../config/db';
import { env } from '../config/env';

async function resetDb() {
  if (process.env.ALLOW_DB_RESET !== 'true') {
    console.error('Refusing to reset database: ALLOW_DB_RESET=true is required');
    process.exit(1);
  }

  let host = 'unknown';
  try {
    host = new URL(env.databaseUrl).host;
  } catch {
    host = 'invalid-url';
  }
  console.log(`WARNING: Wiping public schema on database host: ${host}`);

  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  console.log('Dropped and recreated public schema');

  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Applied src/db/schema.sql');

  await pool.end();

  execSync('npx tsx src/db/seed.ts', { stdio: 'inherit' });
}

resetDb().catch((err) => {
  console.error('db:reset failed:', err);
  process.exit(1);
});
