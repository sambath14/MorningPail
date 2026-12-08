import { z } from 'zod';

export const createOrderSchema = z.object({
  purpose: z.enum(['checkout', 'wallet_topup']),
  walletTopupAmount: z.number().int().min(100).optional(),
  subscriptionIds: z.array(z.string().uuid()).optional(),
  oneTimeItems: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      })
    )
    .optional(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  offerCode: z.string().min(2).optional(),
});

export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});
