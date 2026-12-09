import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { AppError } from '../utils/errorResponse';
import { query } from '../config/db';
import * as walletService from '../services/wallet.service';

export const getMyWallet = asyncHandler(async (req: Request, res: Response) => {
  const wallet = await walletService.getWallet(req.user!.id);
  sendSuccess(res, wallet, 'Wallet fetched');
});

export const getMyLedger = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const result = await walletService.getWalletLedger(req.user!.id, page, limit);
  sendSuccess(res, result.items, 'Wallet ledger fetched', 200, {
    page: result.page,
    limit: result.limit,
    total: result.total,
  });
});

export const adminAdjustWallet = asyncHandler(async (req: Request, res: Response) => {
  const { customerId, type, amount, reason, idempotencyKey } = req.body;
  const custRes = await query(`SELECT id FROM users WHERE id = $1 AND role = 'customer'`, [customerId]);
  if (custRes.rows.length === 0) {
    throw new AppError('Customer not found', 404);
  }
  const result = await walletService.applyWalletEntry({
    customerId,
    type,
    amount,
    source: type === 'credit' ? 'admin_credit' : 'admin_debit',
    reason,
    idempotencyKey,
    checkAvailableForDebit: type === 'debit',
  });
  sendSuccess(
    res,
    {
      applied: result.applied,
      balancePaise: result.balancePaise,
      reservedPaise: result.reservedPaise,
      availablePaise: result.availablePaise,
    },
    result.applied ? 'Wallet adjusted' : 'Duplicate request ignored'
  );
});
