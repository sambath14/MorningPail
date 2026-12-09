import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import * as subscriptionService from '../services/subscription.service';

export const getMySubscriptions = asyncHandler(async (req: Request, res: Response) => {
  const subs = await subscriptionService.listCustomerSubscriptions(req.user!.id);
  sendSuccess(res, subs, 'Subscriptions fetched');
});

export const getSubscriptionById = asyncHandler(async (req: Request, res: Response) => {
  const sub = await subscriptionService.getSubscriptionDetail(
    req.user!.id,
    req.params.id as string
  );
  sendSuccess(res, sub, 'Subscription fetched');
});

export const createSubscription = asyncHandler(async (req: Request, res: Response) => {
  const result = await subscriptionService.createSubscription(req.user!.id, req.body);
  sendSuccess(res, result, result.message, 201);
});

export const skipSubscription = asyncHandler(async (req: Request, res: Response) => {
  const result = await subscriptionService.skipSubscriptionDate(
    req.user!.id,
    req.params.id as string,
    req.body.skipDate
  );
  sendSuccess(res, result, result.message);
});

export const pauseSubscription = asyncHandler(async (req: Request, res: Response) => {
  const result = await subscriptionService.pauseSubscription(
    req.user!.id,
    req.params.id as string,
    req.body.pauseStart,
    req.body.pauseEnd
  );
  sendSuccess(res, result, result.message);
});

export const cancelSubscription = asyncHandler(async (req: Request, res: Response) => {
  const result = await subscriptionService.cancelSubscription(
    req.user!.id,
    req.params.id as string
  );
  sendSuccess(res, result, result.message);
});
