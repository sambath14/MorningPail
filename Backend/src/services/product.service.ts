import { AppError } from '../utils/errorResponse';
import * as productRepo from '../repositories/product.repo';

export async function listProducts(filters: {
  activeOnly?: boolean;
  category?: string;
  featured?: boolean;
}) {
  return productRepo.listProducts(filters);
}

export async function createProduct(data: Parameters<typeof productRepo.createProduct>[0]) {
  if (!data.allow_subscription && !data.allow_one_time) {
    throw new AppError('At least one of allow_subscription or allow_one_time must be true', 400);
  }
  return productRepo.createProduct(data);
}

export async function updateProduct(
  id: string,
  fields: Parameters<typeof productRepo.updateProduct>[1]
) {
  const existing = await productRepo.findProductById(id);
  if (!existing) {
    throw new AppError('Product not found', 404);
  }
  const allowSub = fields.allow_subscription ?? existing.allow_subscription;
  const allowOne = fields.allow_one_time ?? existing.allow_one_time;
  if (!allowSub && !allowOne) {
    throw new AppError('At least one of allow_subscription or allow_one_time must be true', 400);
  }
  return productRepo.updateProduct(id, fields);
}
