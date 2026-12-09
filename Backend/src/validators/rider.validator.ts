import { z } from 'zod';

export const riderDeliveredSchema = z.object({
  clientActionId: z.string().min(1),
  photoBase64: z.string().min(1),
  lat: z.number().optional(),
  lng: z.number().optional(),
  gpsTime: z.string().datetime().optional(),
  deviceTime: z.string().datetime(),
  offsetMs: z.number().int().default(0),
});

export const riderNotDeliveredSchema = z.object({
  clientActionId: z.string().min(1),
  reason: z.string().min(1),
  lat: z.number().optional(),
  lng: z.number().optional(),
  deviceTime: z.string().datetime(),
  offsetMs: z.number().int().default(0),
});

export const riderSyncSchema = z.object({
  actions: z.array(
    z.object({
      clientActionId: z.string().min(1),
      deliveryId: z.string().uuid(),
      status: z.enum(['delivered', 'not_delivered']),
      notDeliveredReason: z.string().optional(),
      deviceTime: z.string().datetime(),
      offsetMs: z.number().int().optional(),
      gpsTime: z.string().datetime().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
      photoBase64: z.string().optional(),
    })
  ),
});

export const riderRouteOrderSchema = z.object({
  stopIds: z.array(z.string().uuid()).min(1),
});
