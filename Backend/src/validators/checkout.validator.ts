import { z } from 'zod';

const cartLineSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('subscription'),
    productId: z.string().uuid(),
    qty: z.number().int().positive(),
    frequency: z.enum(['daily', 'alternate', 'weekdays']),
    weekdays: z.array(z.number().int().min(1).max(7)).optional(),
    planDays: z.union([z.literal(7), z.literal(14), z.literal(28), z.literal(30)]),
  }),
  z.object({
    type: z.literal('one_time'),
    productId: z.string().uuid(),
    qty: z.number().int().positive(),
  }),
  z.object({
    type: z.literal('recharge'),
    amountPaise: z.number().int().min(100),
  }),
]);

export const cartPreviewSchema = z.object({
  lines: z.array(cartLineSchema).min(1),
  offerCode: z.string().min(2).optional(),
});

export const createOrderSchema = z.object({
  lines: z.array(cartLineSchema).min(1),
  expectedPayablePaise: z.number().int().min(100).optional(),
  deliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  offerCode: z.string().min(2).optional(),
});

export const verifyPaymentSchema = z
  .object({
    razorpayOrderId: z.string().min(1).optional(),
    razorpayPaymentId: z.string().min(1).optional(),
    razorpaySignature: z.string().min(1).optional(),
    razorpay_order_id: z.string().min(1).optional(),
    razorpay_payment_id: z.string().min(1).optional(),
    razorpay_signature: z.string().min(1).optional(),
  })
  .superRefine((d, ctx) => {
    if (!(d.razorpayOrderId ?? d.razorpay_order_id)) {
      ctx.addIssue({ code: 'custom', path: ['razorpayOrderId'], message: 'razorpayOrderId is required' });
    }
    if (!(d.razorpayPaymentId ?? d.razorpay_payment_id)) {
      ctx.addIssue({ code: 'custom', path: ['razorpayPaymentId'], message: 'razorpayPaymentId is required' });
    }
    if (!(d.razorpaySignature ?? d.razorpay_signature)) {
      ctx.addIssue({ code: 'custom', path: ['razorpaySignature'], message: 'razorpaySignature is required' });
    }
  });
