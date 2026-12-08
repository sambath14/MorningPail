import { z } from 'zod';

export const adminWalletSchema = z.object({
  type: z.enum(['credit', 'debit']),
  amount: z.number().int().positive(),
  reason: z.string().min(3),
  idempotencyKey: z.string().min(3).optional(),
});

export const updateCustomerLocationSchema = z.object({
  address: z.string().min(3),
  lat: z.number(),
  lng: z.number(),
});

export const assignRiderSchema = z.object({
  riderId: z.string().uuid().nullable(),
  lockAssignment: z.boolean().optional(),
});

export const addRiderSchema = z.object({
  name: z.string().min(2),
  phone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
  address: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export const updateRouteOrderSchema = z.object({
  customerIds: z.array(z.string().uuid()),
});

export const createOfferSchema = z.object({
  code: z.string().min(2),
  title: z.string().min(2),
  description: z.string().min(2),
  type: z.enum(['percentage', 'fixed', 'trial', 'recharge_bonus', 'free_days']),
  value: z.number().int().positive(),
  min_amount: z.number().int().min(0).default(0),
  max_discount: z.number().int().positive().nullable().optional(),
  per_customer_limit: z.number().int().positive().default(1),
  active: z.boolean().default(true),
  valid_from: z.string().datetime().nullable().optional(),
  valid_until: z.string().datetime().nullable().optional(),
});

export const updateOfferSchema = createOfferSchema.partial();

export const putSettingsSchema = z.object({
  order_cutoff_ist: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  rider_lockout_ist: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  order_cutoff: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  rider_lockout: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});
