import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { AppError } from '../utils/errorResponse';
import { env } from '../config/env';
import * as checkoutService from '../services/checkout.service';
import * as offerService from '../services/offer.service';
import * as streakService from '../services/streak.service';

export const previewOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await checkoutService.previewCart(req.user!.id, req.body);
  const { _internal, ...publicPreview } = result;
  sendSuccess(res, publicPreview, 'Cart preview calculated');
});

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await checkoutService.createCheckoutOrder(req.user!.id, req.body);
  sendSuccess(res, result, 'Razorpay order created', 201);
});

export const verifyPayment = asyncHandler(async (req: Request, res: Response) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  const result = await checkoutService.verifyAndSettle(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature
  );
  sendSuccess(res, result, 'Payment verified and settled');
});

export const getCheckoutStatus = asyncHandler(async (req: Request, res: Response) => {
  const result = await checkoutService.getCheckoutStatus(
    req.user!.id,
    req.params.paymentId as string
  );
  sendSuccess(res, result, 'Checkout status fetched');
});

export const razorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
  const signature = req.headers['x-razorpay-signature'] as string | undefined;
  if (!signature || !Buffer.isBuffer(req.body)) {
    throw new AppError('Missing webhook signature or raw body', 400);
  }
  const valid = checkoutService.verifyHmacSignature(
    req.body,
    signature,
    env.razorpayWebhookSecret
  );
  if (!valid) {
    throw new AppError('Invalid webhook signature', 400);
  }

  const event = JSON.parse(req.body.toString('utf8'));
  if (event.event === 'payment.captured') {
    const payment = event.payload?.payment?.entity;
    if (payment?.order_id && payment?.id) {
      await checkoutService.settlePayment(payment.order_id, payment.id);
    }
  }

  sendSuccess(res, { received: true }, 'Webhook processed');
});

export const getOffers = asyncHandler(async (_req: Request, res: Response) => {
  const offers = await offerService.listActiveOffers();
  sendSuccess(res, offers, 'Offers fetched');
});

export const getStreak = asyncHandler(async (req: Request, res: Response) => {
  const streak = await streakService.getCustomerStreak(req.user!.id);
  sendSuccess(res, streak, 'Streak fetched');
});
