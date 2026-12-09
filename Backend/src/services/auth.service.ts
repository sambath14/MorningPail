import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { generateToken } from '../utils/generateToken';
import * as userRepo from '../repositories/user.repo';
import { notifyCustomer } from './customer-notification.service';
import { registerCustomerFcmToken } from './fcm.service';

export async function loginAdmin(email: string, password: string) {
  const admin = await userRepo.findAdminByEmail(email);
  if (!admin || !admin.password_hash) {
    throw new AppError('Invalid email or password', 401);
  }
  const match = await bcrypt.compare(password, admin.password_hash);
  if (!match) {
    throw new AppError('Invalid email or password', 401);
  }
  const token = generateToken({ id: admin.id, role: 'admin' });
  return {
    token,
    user: userRepo.toUserDto(admin),
  };
}

export async function loginWithOtp(
  phone: string,
  otp: string,
  role: 'customer' | 'rider',
  name?: string,
  fcmToken?: string
) {
  if (otp !== env.mockOtp) {
    throw new AppError('Invalid OTP', 401);
  }

  let user = await userRepo.findUserByPhoneAndRole(phone, role);
  if (!user) {
    if (role === 'rider') {
      throw new AppError('Rider account not found. Contact admin.', 404);
    }
    user = await userRepo.createCustomer(phone, name);
    await query(
      `INSERT INTO wallets (customer_id, balance, reserved) VALUES ($1, 0, 0) ON CONFLICT DO NOTHING`,
      [user.id]
    );
  }

  if (!user.active) {
    throw new AppError('Account is inactive', 403);
  }

  if (role === 'customer') {
    if (fcmToken) {
      try {
        await registerCustomerFcmToken(user.id, fcmToken);
      } catch (error) {
        console.error(
          'Failed to persist customer FCM token during login; this device may not receive push notifications.',
          error
        );
      }
    }
    await notifyCustomer(user.id, {
      title: 'Welcome back to MorningPail',
      body: 'You have signed in to your MorningPail account.',
      type: 'login',
      data: { type: 'LOGIN' },
    });
  }

  const token = generateToken({ id: user.id, role: user.role });
  return {
    token,
    user: userRepo.toUserDto(user),
  };
}

export async function createRiderByAdmin(name: string, phone: string) {
  const existing = await userRepo.findUserByPhoneAndRole(phone, 'rider');
  if (existing) {
    throw new AppError('Rider with this phone already exists', 409);
  }
  const rider = await userRepo.createRider(name, phone);
  return userRepo.toUserDto(rider);
}

export async function getProfile(userId: string) {
  const user = await userRepo.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }
  return userRepo.toUserDto(user);
}

export async function updateCustomerProfile(
  userId: string,
  input: {
    name?: string;
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
    deliveryInstructions?: string | null;
  }
) {
  const existing = await userRepo.findUserById(userId);
  if (!existing) {
    throw new AppError('User not found', 404);
  }

  const nextAddress = input.address === undefined ? existing.address : input.address;
  const nextLat = input.lat === undefined ? existing.lat : input.lat;
  const nextLng = input.lng === undefined ? existing.lng : input.lng;
  const locationConfirmed = Boolean(nextAddress && nextLat !== null && nextLng !== null);

  const res = await query<userRepo.UserRow>(
    `UPDATE users
     SET name = CASE WHEN $1::boolean THEN $2 ELSE name END,
         address = CASE WHEN $3::boolean THEN $4 ELSE address END,
         lat = CASE WHEN $5::boolean THEN $6 ELSE lat END,
         lng = CASE WHEN $7::boolean THEN $8 ELSE lng END,
         delivery_instructions = CASE WHEN $9::boolean THEN $10 ELSE delivery_instructions END,
         location_confirmed = $11
     WHERE id = $12 AND role = 'customer'
     RETURNING *`,
    [
      input.name !== undefined,
      input.name ?? null,
      input.address !== undefined,
      input.address ?? null,
      input.lat !== undefined,
      input.lat ?? null,
      input.lng !== undefined,
      input.lng ?? null,
      input.deliveryInstructions !== undefined,
      input.deliveryInstructions ?? null,
      locationConfirmed,
      userId,
    ]
  );

  if (res.rows.length === 0) {
    throw new AppError('Customer not found', 404);
  }
  return userRepo.toUserDto(res.rows[0]);
}
