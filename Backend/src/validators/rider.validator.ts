import { z } from 'zod';

export const riderSyncSchema = z.object({
  actions: z.array(
    z.object({
      clientActionId: z.string().min(1),
      deliveryId: z.string().uuid(),
      status: z.enum(['delivered', 'not_delivered']),
      notDeliveredReason: z.string().optional(),
      deviceTime: z.string().datetime(),
      offsetMinutes: z.number().int().optional(),
      gpsTime: z.string().datetime().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
      photoBase64: z.string().optional(),
    })
  ),
});
