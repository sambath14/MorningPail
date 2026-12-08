import { z } from 'zod';

export const adminWalletAdjustSchema = z.object({
  customerId: z.string().uuid(),
  type: z.enum(['credit', 'debit']),
  amount: z.number().int().positive(),
  reason: z.string().min(3),
  idempotencyKey: z.string().min(3),
});
