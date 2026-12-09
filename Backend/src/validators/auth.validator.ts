import { z } from 'zod';

export const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const otpLoginSchema = z.object({
  phone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
  otp: z.string().min(4),
  role: z.enum(['customer', 'rider']),
  name: z.string().min(1).optional(),
  fcmToken: z.string().min(1).max(4096).optional(),
});

export const createRiderSchema = z.object({
  name: z.string().min(2),
  phone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
});
