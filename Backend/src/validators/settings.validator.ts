import { z } from 'zod';

export const updateSettingsSchema = z.object({
  order_cutoff_ist: z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:MM').optional(),
  rider_lockout_ist: z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:MM').optional(),
});
