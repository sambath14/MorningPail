import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { AppError } from '../utils/errorResponse';
import { env } from '../config/env';
import * as riderService from '../services/rider.service';
import * as jobService from '../services/job.service';
import * as complaintService from '../services/complaint.service';

export const getRoute = asyncHandler(async (req: Request, res: Response) => {
  const route = await riderService.getRiderRoute(req.user!.id);
  sendSuccess(res, route, 'Rider route fetched');
});

export const updateRouteOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await riderService.updateTodayRouteOrder(req.user!.id, req.body.stopIds);
  sendSuccess(res, result, 'Route order updated');
});

export const syncActions = asyncHandler(async (req: Request, res: Response) => {
  const results = await riderService.syncRiderActions(req.user!.id, req.body.actions);
  sendSuccess(res, results, 'Sync processed');
});

export const markStopDelivered = asyncHandler(async (req: Request, res: Response) => {
  const { clientActionId, photoBase64, lat, lng, gpsTime, deviceTime, offsetMs } = req.body;
  const [outcome] = await riderService.syncRiderActions(req.user!.id, [
    {
      clientActionId,
      deliveryId: req.params.deliveryId as string,
      status: 'delivered',
      photoBase64,
      lat,
      lng,
      gpsTime,
      deviceTime,
      offsetMs: offsetMs ?? 0,
    },
  ]);
  sendSuccess(
    res,
    {
      result: outcome.result,
      reason: outcome.reason ?? null,
      stopStatus: outcome.stopStatus ?? 'delivered',
    },
    'Stop action processed'
  );
});

export const markStopNotDelivered = asyncHandler(async (req: Request, res: Response) => {
  const { clientActionId, reason, lat, lng, deviceTime, offsetMs } = req.body;
  const [outcome] = await riderService.syncRiderActions(req.user!.id, [
    {
      clientActionId,
      deliveryId: req.params.deliveryId as string,
      status: 'not_delivered',
      notDeliveredReason: reason,
      lat,
      lng,
      deviceTime,
      offsetMs: offsetMs ?? 0,
    },
  ]);
  sendSuccess(
    res,
    {
      result: outcome.result,
      reason: outcome.reason ?? null,
      stopStatus: outcome.stopStatus ?? 'not_delivered',
    },
    'Stop action processed'
  );
});

export const createRiderComplaint = asyncHandler(async (req: Request, res: Response) => {
  const created = await complaintService.createComplaint(req.user!.id, 'rider', req.body);
  sendSuccess(res, created, 'Complaint submitted', 201);
});

export const listRiderComplaints = asyncHandler(async (req: Request, res: Response) => {
  const list = await complaintService.listMyComplaints(req.user!.id);
  sendSuccess(res, list, 'Complaints fetched');
});

export const tickJobs = asyncHandler(async (req: Request, res: Response) => {
  const secret = req.headers['x-internal-secret'] as string | undefined;
  if (!env.jobSecret || secret !== env.jobSecret) {
    throw new AppError('Unauthorized internal job call', 401);
  }
  const result = await jobService.runDailyTickJob();
  sendSuccess(res, result, result.ran ? 'Daily tick executed' : 'Already executed today');
});

export const confirmBottlePickup = asyncHandler(async (req: Request, res: Response) => {
  const data = await riderService.confirmBottlePickup(req.user!.id, req.params.stopId as string);
  sendSuccess(res, data, 'Bottle pickup confirmed');
});

export const confirmBottlePickupById = asyncHandler(async (req: Request, res: Response) => {
  const data = await riderService.confirmBottlePickupById(req.user!.id, req.params.id as string);
  sendSuccess(res, data, 'Bottle pickup confirmed');
});

export const getProgress = asyncHandler(async (req: Request, res: Response) => {
  const data = await riderService.getRiderProgress(req.user!.id);
  sendSuccess(res, data, 'Rider progress fetched');
});

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const data = await riderService.getRiderProfile(req.user!.id);
  sendSuccess(res, data, 'Rider profile fetched');
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, vehicleNumber } = req.body;
  const data = await riderService.updateRiderProfile(req.user!.id, {
    name,
    email,
    vehicleNumber,
  });
  sendSuccess(res, data, 'Rider profile updated');
});
