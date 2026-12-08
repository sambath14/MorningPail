import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import * as orderService from '../services/order.service';

export const getMyOrders = asyncHandler(async (req: Request, res: Response) => {
  const orders = await orderService.listCustomerOrders(req.user!.id);
  sendSuccess(res, orders, 'Orders fetched');
});

export const cancelOrder = asyncHandler(async (req: Request, res: Response) => {
  const result = await orderService.cancelOneTimeOrder(req.user!.id, req.params.id as string);
  sendSuccess(res, result, 'Order cancelled and refunded to wallet');
});
