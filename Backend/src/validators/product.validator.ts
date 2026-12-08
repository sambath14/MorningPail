import { z } from 'zod';

export const createProductSchema = z
  .object({
    name: z.string().min(2),
    unit: z.string().min(1),
    price: z.number().int().positive(),
    allow_subscription: z.boolean().default(true),
    allow_one_time: z.boolean().default(true),
    active: z.boolean().default(true),
    image_url: z.string().url().optional().nullable(),
    category: z.string().min(1),
    is_featured: z.boolean().default(false),
  })
  .refine((d) => d.allow_subscription || d.allow_one_time, {
    message: 'At least one of allow_subscription or allow_one_time must be true',
  });

export const updateProductSchema = z.object({
  name: z.string().min(2).optional(),
  unit: z.string().min(1).optional(),
  price: z.number().int().positive().optional(),
  allow_subscription: z.boolean().optional(),
  allow_one_time: z.boolean().optional(),
  active: z.boolean().optional(),
  image_url: z.string().url().optional().nullable(),
  category: z.string().min(1).optional(),
  is_featured: z.boolean().optional(),
});
