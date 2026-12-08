import { Router } from 'express';
import * as walletController from '../controllers/wallet.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { adminWalletAdjustSchema } from '../validators/wallet.validator';

const router = Router();

router.get('/', authenticate, authorize('customer'), walletController.getMyWallet);
router.get('/ledger', authenticate, authorize('customer'), walletController.getMyLedger);
router.post('/admin/adjust', authenticate, authorize('admin'), validate(adminWalletAdjustSchema), walletController.adminAdjustWallet);

export default router;
