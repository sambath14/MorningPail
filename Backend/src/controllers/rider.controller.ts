import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { AppError } from '../utils/errorResponse';
import { env } from '../config/env';
import * as riderService from '../services/rider.service';
import * as jobService from '../services/job.service';

export const getRoute = asyncHandler(async (req: Request, res: Response) => {
  const stops = await riderService.getRiderRoute(req.user!.id);
  sendSuccess(res, stops, 'Rider route fetched');
});

export const syncActions = asyncHandler(async (req: Request, res: Response) => {
  const results = await riderService.syncRiderActions(req.user!.id, req.body.actions);
  sendSuccess(res, results, 'Sync processed');
});

export const tickJobs = asyncHandler(async (req: Request, res: Response) => {
  const secret = req.headers['x-internal-secret'] as string | undefined;
  if (!env.internalJobSecret || secret !== env.internalJobSecret) {
    throw new AppError('Unauthorized internal job call', 401);
  }
  const result = await jobService.runDailyTickJob();
  sendSuccess(res, result, result.ran ? 'Daily tick executed' : 'Already executed today');
});
