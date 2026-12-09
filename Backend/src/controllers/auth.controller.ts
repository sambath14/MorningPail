import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import * as authService from '../services/auth.service';
import * as adminService from '../services/admin.service';
import { z } from 'zod';
import { removeCustomerFcmToken } from '../services/fcm.service';

export const adminLogin = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await authService.loginAdmin(email, password);
  sendSuccess(res, result, 'Admin logged in');
});

export const otpLogin = asyncHandler(async (req: Request, res: Response) => {
  const { phone, otp, role, name, fcmToken } = req.body;
  const result = await authService.loginWithOtp(phone, otp, role, name, fcmToken);
  sendSuccess(res, result, 'Logged in successfully');
});

export const logoutSchema = z
  .object({
    fcmToken: z.string().min(1).max(4096).optional(),
  })
  .default({});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  if (req.user!.role === 'customer') {
    await removeCustomerFcmToken(req.user!.id, req.body.fcmToken);
  }
  sendSuccess(res, { loggedOut: true }, 'Logged out successfully');
});

export const createRider = asyncHandler(async (req: Request, res: Response) => {
  const { name, phone } = req.body;
  const rider = await authService.createRiderByAdmin(name, phone);
  sendSuccess(res, rider, 'Rider created', 201);
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const profile = await authService.getProfile(req.user!.id);
  sendSuccess(res, profile, 'Profile fetched');
});

export const updateMyLocation = asyncHandler(async (req: Request, res: Response) => {
  const { address, lat, lng } = req.body;
  const updated = await adminService.updateCustomerLocation(req.user!.id, address, lat, lng);
  sendSuccess(res, updated, 'Location updated');
});
