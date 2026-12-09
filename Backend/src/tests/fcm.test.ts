import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  cert: vi.fn((account) => ({ account })),
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(),
  getMessaging: vi.fn(),
  sendEachForMulticast: vi.fn(),
}));

vi.mock('../config/db', () => ({ query: mocks.query }));
vi.mock('firebase-admin/app', () => ({
  cert: mocks.cert,
  getApps: mocks.getApps,
  initializeApp: mocks.initializeApp,
}));
vi.mock('firebase-admin/messaging', () => ({ getMessaging: mocks.getMessaging }));

import {
  registerCustomerFcmToken,
  removeCustomerFcmToken,
  sendCustomerPush,
} from '../services/fcm.service';

describe('FCM token service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
      project_id: 'test-project',
      client_email: 'firebase@test-project.iam.gserviceaccount.com',
      private_key: 'first-line\\nsecond-line',
    });
    mocks.getMessaging.mockReturnValue({
      sendEachForMulticast: mocks.sendEachForMulticast,
    });
  });

  it('upserts a customer device token', async () => {
    mocks.query.mockResolvedValue({ rows: [], rowCount: 1 });

    await registerCustomerFcmToken('customer-1', 'device-token-1');

    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('ON CONFLICT (token) DO UPDATE'),
      ['customer-1', 'device-token-1']
    );
  });

  it('removes only the specified customer token or all their tokens on logout', async () => {
    mocks.query.mockResolvedValue({ rows: [], rowCount: 1 });

    await removeCustomerFcmToken('customer-1', 'device-token-1');
    await removeCustomerFcmToken('customer-1');

    expect(mocks.query).toHaveBeenNthCalledWith(
      1,
      'DELETE FROM customer_fcm_tokens WHERE customer_id = $1 AND token = $2',
      ['customer-1', 'device-token-1']
    );
    expect(mocks.query).toHaveBeenNthCalledWith(
      2,
      'DELETE FROM customer_fcm_tokens WHERE customer_id = $1',
      ['customer-1']
    );
  });

  it('warns and returns without throwing when Firebase credentials are missing', async () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    mocks.query.mockResolvedValue({ rows: [{ token: 'device-token' }] });
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(
      sendCustomerPush('customer-1', { title: 'Welcome', body: 'Signed in' }, { type: 'LOGIN' })
    ).resolves.toEqual({ sent: 0 });

    expect(warning).toHaveBeenCalledWith(
      'FCM is disabled: FIREBASE_SERVICE_ACCOUNT is not configured.'
    );
    expect(mocks.getMessaging).not.toHaveBeenCalled();
    warning.mockRestore();
  });

  it('sends to registered tokens and deactivates invalid tokens', async () => {
    mocks.query.mockImplementation(async (sql: string) => {
      if (sql.includes('SELECT token')) {
        return {
          rows: [
            { token: 'valid-token' },
            { token: 'expired-token' },
            { token: 'malformed-token' },
          ],
        };
      }
      return { rows: [], rowCount: 1 };
    });
    mocks.sendEachForMulticast.mockResolvedValue({
      successCount: 1,
      responses: [
        { success: true },
        { success: false, error: { code: 'messaging/registration-token-not-registered' } },
        { success: false, error: { code: 'messaging/invalid-registration-token' } },
      ],
    });

    const result = await sendCustomerPush(
      'customer-1',
      { title: 'Welcome', body: 'Signed in' },
      { type: 'LOGIN' }
    );

    expect(result).toEqual({ sent: 1 });
    expect(mocks.cert).toHaveBeenCalledWith({
      projectId: 'test-project',
      clientEmail: 'firebase@test-project.iam.gserviceaccount.com',
      privateKey: 'first-line\nsecond-line',
    });
    expect(mocks.sendEachForMulticast).toHaveBeenCalledWith({
      tokens: ['valid-token', 'expired-token', 'malformed-token'],
      notification: { title: 'Welcome', body: 'Signed in' },
      data: { type: 'LOGIN' },
    });
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('SET active = false'),
      ['expired-token']
    );
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('SET active = false'),
      ['malformed-token']
    );
  });
});
