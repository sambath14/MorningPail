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
    user: { id: admin.id, role: admin.role, name: admin.name, email: admin.email },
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
    user: {
      id: user.id,
      role: user.role,
      name: user.name,
      phone: user.phone,
    },
  };
}

export async function createRiderByAdmin(name: string, phone: string) {
  const existing = await userRepo.findUserByPhoneAndRole(phone, 'rider');
  if (existing) {
    throw new AppError('Rider with this phone already exists', 409);
  }
  const rider = await userRepo.createRider(name, phone);
  return { id: rider.id, role: rider.role, name: rider.name, phone: rider.phone };
}

export async function getProfile(userId: string) {
  const user = await userRepo.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    email: user.email,
    address: user.address,
    lat: user.lat,
    lng: user.lng,
  };
}
