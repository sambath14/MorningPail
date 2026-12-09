import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';
import { generateToken } from '../utils/generateToken';
import * as userRepo from '../repositories/user.repo';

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
  name?: string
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
    address?: string;
    lat?: number;
    lng?: number;
    deliveryInstructions?: string | null;
  }
) {
  const existing = await userRepo.findUserById(userId);
  if (!existing) {
    throw new AppError('User not found', 404);
  }

  const nextAddress = input.address ?? existing.address;
  const nextLat = input.lat ?? existing.lat;
  const nextLng = input.lng ?? existing.lng;
  const locationConfirmed = Boolean(nextAddress && nextLat !== null && nextLng !== null);

  const res = await query<userRepo.UserRow>(
    `UPDATE users
     SET name = COALESCE($1, name),
         address = COALESCE($2, address),
         lat = COALESCE($3, lat),
         lng = COALESCE($4, lng),
         delivery_instructions = COALESCE($5, delivery_instructions),
         location_confirmed = $6
     WHERE id = $7
     RETURNING *`,
    [
      input.name ?? null,
      input.address ?? null,
      input.lat ?? null,
      input.lng ?? null,
      input.deliveryInstructions === undefined ? null : input.deliveryInstructions,
      locationConfirmed,
      userId,
    ]
  );

  return userRepo.toUserDto(res.rows[0]);
}
