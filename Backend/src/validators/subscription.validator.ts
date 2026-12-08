import { z } from 'zod';

export const createSubscriptionSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  frequency: z.enum(['daily', 'alternate', 'weekdays']),
  planDays: z.union([z.literal(7), z.literal(14), z.literal(28), z.literal(30)]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const skipSubscriptionSchema = z.object({
  skipDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const pauseSubscriptionSchema = z.object({
  pauseStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pauseEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
