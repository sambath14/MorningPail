import fs from 'fs';
import path from 'path';
import { pool } from '../config/db';

async function applySchema() {
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Applied src/db/schema.sql successfully');
  await pool.end();
}

applySchema().catch((err) => {
  console.error('Failed to apply schema:', err);
  process.exit(1);
});
