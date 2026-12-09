import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';

const router = Router();

router.use(authenticate, authorize('customer'));

router.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const rawCount =
      typeof req.body.bottleCount === 'string'
        ? req.body.bottleCount.trim()
        : req.body.bottleCount;
    const bottleCount =
      typeof rawCount === 'boolean' || rawCount === '' || rawCount === null || rawCount === undefined
        ? NaN
        : Number(rawCount);
    const notes =
      typeof req.body.notes === 'string' && req.body.notes.trim().length > 0
        ? req.body.notes.trim()
        : null;
    if (!Number.isInteger(bottleCount) || bottleCount < 1) {
      throw new AppError('bottleCount must be a positive integer', 400, 'VALIDATION_ERROR');
    }

    const result = await query<{
      id: string;
      customer_id: string;
      bottle_count: number;
      status: string;
      notes: string | null;
      requested_at: Date;
    }>(
      `INSERT INTO bottle_returns (customer_id, bottle_count, notes)
       VALUES ($1, $2, $3)
       RETURNING id, customer_id, bottle_count, status, notes, requested_at`,
      [req.user!.id, bottleCount, notes]
    );
    const r = result.rows[0];
    sendSuccess(
      res,
      {
        id: r.id,
        customerId: r.customer_id,
        bottleCount: r.bottle_count,
        status: r.status,
        notes: r.notes,
        requestedAt: new Date(r.requested_at).toISOString(),
      },
      'Bottle return request submitted',
      201
    );
  })
);

router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await query<{
      id: string;
      bottle_count: number;
      status: string;
      notes: string | null;
      requested_at: Date;
      picked_up_at: Date | null;
    }>(
      `SELECT id, bottle_count, status, notes, requested_at, picked_up_at
       FROM bottle_returns
       WHERE customer_id = $1
       ORDER BY requested_at DESC
       LIMIT 50`,
      [req.user!.id]
    );
    const bottleReturns = result.rows.map((r) => ({
      id: r.id,
      bottleCount: r.bottle_count,
      status: r.status,
      notes: r.notes,
      requestedAt: new Date(r.requested_at).toISOString(),
      pickedUpAt: r.picked_up_at ? new Date(r.picked_up_at).toISOString() : null,
    }));
    const pendingList = bottleReturns.filter((b) => b.status === 'pending');
    const totalPendingBottles = pendingList.reduce((sum, b) => sum + b.bottleCount, 0);

    res.status(200).json({
      success: true,
      message: 'Bottle returns fetched',
      data: bottleReturns,
      bottleReturns,
      pendingCount: pendingList.length,
      totalPendingBottles,
    });
  })
);

export default router;
