import http from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../app';
import { pool } from '../config/db';

let server: http.Server;
let baseUrl: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await pool.end();
});

async function request(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

describe('Backend API Integration', { timeout: 15000 }, () => {
  it('GET /health returns 200 ok', async () => {
    const { status, body } = await request('/health');
    expect(status).toBe(200);
    expect(body?.success).toBe(true);
    expect(body?.data?.status).toBe('ok');
  });

  it('GET /api/admin/dashboard rejects unauthenticated requests with 401', async () => {
    const { status, body } = await request('/api/admin/dashboard');
    expect(status).toBe(401);
    expect(body?.success).toBe(false);
  });

  it('POST /api/admin/auth/login rejects invalid credentials with 401', async () => {
    const { status, body } = await request('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'invalid@morningpail.in', password: 'wrong' }),
    });
    expect(status).toBe(401);
    expect(body?.success).toBe(false);
  });

  it('POST /api/auth/login rejects empty payload with 400', async () => {
    const { status, body } = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(status).toBe(400);
    expect(body?.success).toBe(false);
  });

  it('POST /api/internal/jobs/tick rejects missing secret with 401', async () => {
    const { status, body } = await request('/api/internal/jobs/tick', {
      method: 'POST',
    });
    expect(status).toBe(401);
    expect(body?.success).toBe(false);
  });

  it('GET /api/products returns array data when DB is connected', async () => {
    const { status, body } = await request('/api/products');
    expect(status).toBe(200);
    expect(body?.success).toBe(true);
    expect(Array.isArray(body?.data)).toBe(true);
  });
});
