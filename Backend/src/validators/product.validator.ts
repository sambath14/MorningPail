import { z } from 'zod';

const freqEnum = z.enum(['daily', 'alternate', 'weekdays']);
const planDayEnum = z.union([z.literal(7), z.literal(14), z.literal(28), z.literal(30)]);

export const createProductSchema = z
  .object({
    name: z.string().min(2),
    unit: z.string().min(1),
    pricePaise: z.number().int().positive().optional(),
    price: z.number().int().positive().optional(),
    description: z.string().optional().nullable(),
    allowSubscription: z.boolean().optional(),
    allow_subscription: z.boolean().optional(),
    allowOneTime: z.boolean().optional(),
    allow_one_time: z.boolean().optional(),
    subscriptionFrequencies: z.array(freqEnum).optional(),
    subscription_frequencies: z.array(freqEnum).optional(),
    subscriptionPlanDays: z.array(planDayEnum).optional(),
    subscription_plan_days: z.array(planDayEnum).optional(),
    active: z.boolean().default(true),
    imageUrl: z.string().url().optional().nullable(),
    image_url: z.string().url().optional().nullable(),
    category: z.string().min(1),
    isFeatured: z.boolean().optional(),
    is_featured: z.boolean().optional(),
  })
  .superRefine((d, ctx) => {
    if ((d.pricePaise ?? d.price) === undefined) {
      ctx.addIssue({ code: 'custom', path: ['pricePaise'], message: 'pricePaise is required' });
    }
    const allowSub = d.allowSubscription ?? d.allow_subscription ?? true;
    const allowOne = d.allowOneTime ?? d.allow_one_time ?? true;
    if (!allowSub && !allowOne) {
      ctx.addIssue({
        code: 'custom',
        path: ['allowOneTime'],
        message: 'allowOneTime or allowSubscription must be true',
      });
    }
    if (allowSub) {
      const freqs = d.subscriptionFrequencies ?? d.subscription_frequencies ?? ['daily', 'alternate', 'weekdays'];
      const days = d.subscriptionPlanDays ?? d.subscription_plan_days ?? [7, 14, 28, 30];
      if (freqs.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['subscriptionFrequencies'],
          message: 'subscriptionFrequencies must be non-empty when allowSubscription is true',
        });
      }
      if (days.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['subscriptionPlanDays'],
          message: 'subscriptionPlanDays must be non-empty when allowSubscription is true',
        });
      }
    }
  });

export const updateProductSchema = z.object({
  name: z.string().min(2).optional(),
  unit: z.string().min(1).optional(),
  pricePaise: z.number().int().positive().optional(),
  price: z.number().int().positive().optional(),
  description: z.string().optional().nullable(),
  allowSubscription: z.boolean().optional(),
  allow_subscription: z.boolean().optional(),
  allowOneTime: z.boolean().optional(),
  allow_one_time: z.boolean().optional(),
  subscriptionFrequencies: z.array(freqEnum).optional(),
  subscription_frequencies: z.array(freqEnum).optional(),
  subscriptionPlanDays: z.array(planDayEnum).optional(),
  subscription_plan_days: z.array(planDayEnum).optional(),
  active: z.boolean().optional(),
  imageUrl: z.string().url().optional().nullable(),
  image_url: z.string().url().optional().nullable(),
  category: z.string().min(1).optional(),
  isFeatured: z.boolean().optional(),
  is_featured: z.boolean().optional(),
});
