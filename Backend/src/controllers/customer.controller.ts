import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { getISTIsoString } from '../utils/istTime';
import * as authService from '../services/auth.service';
import * as subscriptionService from '../services/subscription.service';
import * as notificationService from '../services/notification.service';
import * as complaintService from '../services/complaint.service';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).optional(),
  address: z.string().trim().min(3).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  deliveryInstructions: z.string().nullable().optional(),
});

export const markReadSchema = z
  .object({
    id: z.string().uuid().optional(),
    all: z.boolean().optional(),
  })
  .refine((d) => d.id !== undefined || d.all === true, {
    message: 'Either id or all: true is required',
  });

export const createComplaintSchema = z.object({
  type: z.string().min(2),
  text: z.string().min(3),
  photoBase64: z.string().nullable().optional(),
});

export const getTime = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(
    res,
    {
      serverTime: getISTIsoString(),
      timezone: 'Asia/Kolkata',
    },
    'Server time fetched'
  );
});

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const profile = await authService.getProfile(req.user!.id);
  sendSuccess(res, profile, 'Profile fetched');
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const updated = await authService.updateCustomerProfile(req.user!.id, req.body);
  sendSuccess(res, updated, 'Profile updated');
});

export const getCalendar = asyncHandler(async (req: Request, res: Response) => {
  const month = String(req.query.month || '');
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new (await import('../utils/errorResponse')).AppError(
      'Query param month must be YYYY-MM',
      400,
      undefined,
      'VALIDATION_ERROR'
    );
  }
  const calendar = await subscriptionService.getCustomerCalendar(req.user!.id, month);
  sendSuccess(res, calendar, 'Calendar fetched');
});

export const getNotifications = asyncHandler(async (req: Request, res: Response) => {
  const parsedPage = Number(req.query.page ?? 1);
  const parsedLimit = Number(req.query.limit ?? 20);
  if (
    !Number.isInteger(parsedPage) ||
    parsedPage < 1 ||
    !Number.isInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > 100
  ) {
    throw new (await import('../utils/errorResponse')).AppError(
      'page must be a positive integer and limit must be between 1 and 100',
      400,
      undefined,
      'VALIDATION_ERROR'
    );
  }
  const page = parsedPage;
  const limit = parsedLimit;
  const result = await notificationService.listNotifications(req.user!.id, page, limit);
  return res.status(200).json({
    success: true,
    message: 'Notifications fetched',
    data: result.items,
    notifications: result.items,
    page: result.page,
    limit: result.limit,
    total: result.total,
    unreadCount: result.unreadCount,
  });
});

export const markNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  const result = await notificationService.markNotificationsRead(req.user!.id, req.body);
  sendSuccess(res, result, 'Notifications marked as read');
});

export const createCustomerComplaint = asyncHandler(async (req: Request, res: Response) => {
  const created = await complaintService.createComplaint(req.user!.id, 'customer', req.body);
  sendSuccess(res, created, 'Complaint submitted', 201);
});

export const listCustomerComplaints = asyncHandler(async (req: Request, res: Response) => {
  const list = await complaintService.listMyComplaints(req.user!.id);
  sendSuccess(res, list, 'Complaints fetched');
});
