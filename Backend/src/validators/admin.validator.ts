import { z } from 'zod';

export const adminWalletSchema = z
  .object({
    type: z.enum(['credit', 'debit']),
    amount: z.number().int().positive().optional(),
    amountPaise: z.number().int().positive().optional(),
    reason: z.string().trim().min(3),
    idempotencyKey: z.string().min(3).optional(),
  })
  .refine((d) => (d.amount ?? d.amountPaise) !== undefined, {
    message: 'amount (or amountPaise) is required',
    path: ['amount'],
  });

export const updateCustomerLocationSchema = z.object({
  address: z.string().trim().min(3),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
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
  code: z.string().min(2).optional(),
  title: z.string().min(2),
  description: z.string().min(2),
  type: z.enum(['recharge_bonus', 'subscription_discount', 'trial_price', 'free_days']),
  discountType: z.enum(['percent', 'flat']).nullable().optional(),
  discount_type: z.enum(['percent', 'flat']).nullable().optional(),
  value: z.number().int().positive(),
  minAmountPaise: z.number().int().min(0).optional(),
  min_amount: z.number().int().min(0).optional(),
  maxDiscountPaise: z.number().int().positive().nullable().optional(),
  max_discount: z.number().int().positive().nullable().optional(),
  trialDays: z.number().int().positive().nullable().optional(),
  trial_days: z.number().int().positive().nullable().optional(),
  trialPricePaise: z.number().int().positive().nullable().optional(),
  trial_price: z.number().int().positive().nullable().optional(),
  freeDays: z.number().int().positive().nullable().optional(),
  free_days: z.number().int().positive().nullable().optional(),
  planDays: z.array(z.number().int().positive()).nullable().optional(),
  plan_days: z.array(z.number().int().positive()).nullable().optional(),
  eligibility: z.enum(['all', 'new', 'existing']).default('all'),
  perCustomerLimit: z.number().int().positive().optional(),
  per_customer_limit: z.number().int().positive().optional(),
  totalLimit: z.number().int().positive().nullable().optional(),
  total_limit: z.number().int().positive().nullable().optional(),
  active: z.boolean().default(true),
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  valid_from: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  valid_until: z.string().datetime({ offset: true }).nullable().optional(),
});

export const updateOfferSchema = createOfferSchema.partial();

export const putSettingsSchema = z.object({
  order_cutoff_ist: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  rider_lockout_ist: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  rider_start_time_ist: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  order_cutoff: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  rider_lockout: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  orderCutoff: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  riderLockout: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  orderCutoffTimeIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  riderLockoutTimeIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  riderStartTimeIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export const resolveComplaintSchema = z.object({
  message: z.string().min(1, 'Message is required'),
  refundAmountPaise: z.number().int().min(0).optional(),
});

export const updateOrderDeliveryDateSchema = z.object({
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'deliveryDate must be YYYY-MM-DD'),
});

export const bulkUpdateOrderDeliveryDateSchema = z.object({
  orderIds: z.array(z.string().uuid()).min(1, 'At least one orderId is required'),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'deliveryDate must be YYYY-MM-DD'),
});
