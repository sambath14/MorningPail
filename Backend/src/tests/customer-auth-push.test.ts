import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findUserByPhoneAndRole: vi.fn(),
  createCustomer: vi.fn(),
  toUserDto: vi.fn((user) => ({ id: user.id, role: user.role })),
  query: vi.fn(),
  generateToken: vi.fn(() => 'jwt-token'),
  registerCustomerFcmToken: vi.fn(),
  sendCustomerPush: vi.fn(),
  createNotification: vi.fn(),
}));

vi.mock('../config/env', () => ({ env: { mockOtp: '123456' } }));
vi.mock('../config/db', () => ({ query: mocks.query }));
vi.mock('../repositories/user.repo', () => ({
  findUserByPhoneAndRole: mocks.findUserByPhoneAndRole,
  createCustomer: mocks.createCustomer,
  toUserDto: mocks.toUserDto,
}));
vi.mock('../utils/generateToken', () => ({ generateToken: mocks.generateToken }));
vi.mock('../services/fcm.service', () => ({
  registerCustomerFcmToken: mocks.registerCustomerFcmToken,
  sendCustomerPush: mocks.sendCustomerPush,
}));
vi.mock('../services/notification.service', () => ({
  createNotification: mocks.createNotification,
}));

import { loginWithOtp } from '../services/auth.service';

describe('customer login push', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUserByPhoneAndRole.mockResolvedValue({
      id: 'customer-1',
      role: 'customer',
      active: true,
    });
    mocks.createNotification.mockResolvedValue(undefined);
    mocks.registerCustomerFcmToken.mockResolvedValue(undefined);
    mocks.sendCustomerPush.mockResolvedValue({ sent: 0 });
  });

  it('registers the supplied token before sending the customer login notification', async () => {
    const events: string[] = [];
    mocks.registerCustomerFcmToken.mockImplementation(async () => {
      events.push('register');
    });
    mocks.sendCustomerPush.mockImplementation(async () => {
      events.push('push');
      return { sent: 0 };
    });

    const result = await loginWithOtp('9999000001', '123456', 'customer', undefined, 'fcm-token');

    expect(result.token).toBe('jwt-token');
    expect(events).toEqual(['register', 'push']);
    expect(mocks.createNotification).toHaveBeenCalledWith(
      'customer-1',
      'Welcome back to MorningPail',
      'You have signed in to your MorningPail account.',
      'login'
    );
    expect(mocks.sendCustomerPush).toHaveBeenCalledWith(
      'customer-1',
      {
        title: 'Welcome back to MorningPail',
        body: 'You have signed in to your MorningPail account.',
      },
      { type: 'LOGIN' }
    );
  });

  it('does not fail login when Firebase delivery fails or no token was supplied', async () => {
    mocks.sendCustomerPush.mockRejectedValue(new Error('Firebase unavailable'));

    const result = await loginWithOtp('9999000001', '123456', 'customer');

    expect(result.token).toBe('jwt-token');
    expect(mocks.registerCustomerFcmToken).not.toHaveBeenCalled();
    expect(mocks.sendCustomerPush).toHaveBeenCalledOnce();
  });

  it('does not send customer pushes for rider OTP login', async () => {
    mocks.findUserByPhoneAndRole.mockResolvedValue({
      id: 'rider-1',
      role: 'rider',
      active: true,
    });

    await loginWithOtp('9999000002', '123456', 'rider', undefined, 'ignored-token');

    expect(mocks.registerCustomerFcmToken).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
    expect(mocks.sendCustomerPush).not.toHaveBeenCalled();
  });
});
