import { Router } from 'express';
import * as productController from '../controllers/product.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { createProductSchema, updateProductSchema } from '../validators/product.validator';

const router = Router();

router.get('/', productController.getProducts);
router.get('/admin/all', authenticate, authorize('admin'), productController.adminGetProducts);
router.post('/admin', authenticate, authorize('admin'), validate(createProductSchema), productController.createProduct);
router.patch('/admin/:id', authenticate, authorize('admin'), validate(updateProductSchema), productController.updateProduct);

export default router;
