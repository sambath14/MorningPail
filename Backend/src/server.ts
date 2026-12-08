import app from './app';
import { env } from './config/env';
import { pool } from './config/db';

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('PostgreSQL connected');
    app.listen(env.port, () => {
      console.log(`MorningPail backend listening on port ${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
