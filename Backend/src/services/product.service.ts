import { AppError } from '../utils/errorResponse';
import * as productRepo from '../repositories/product.repo';

export async function listProducts(filters: {
  activeOnly?: boolean;
  category?: string;
  featured?: boolean;
}) {
  const rows = await productRepo.listProducts(filters);
  return rows.map(productRepo.toProductDto);
}

export async function getProductById(id: string) {
  const row = await productRepo.findProductById(id);
  if (!row) {
    throw new AppError('Product not found', 404);
  }
  return productRepo.toProductDto(row);
}

export async function createProduct(input: Record<string, unknown>) {
  const allowSub = (input.allowSubscription ?? input.allow_subscription ?? true) as boolean;
  const allowOne = (input.allowOneTime ?? input.allow_one_time ?? true) as boolean;
  const freqs = (input.subscriptionFrequencies ?? input.subscription_frequencies ?? ['daily', 'alternate', 'weekdays']) as string[];
  const days = (input.subscriptionPlanDays ?? input.subscription_plan_days ?? [7, 14, 28, 30]) as number[];

  if (!allowSub && !allowOne) {
    throw new AppError('allowOneTime or allowSubscription must be true', 400);
  }
  if (allowSub && (freqs.length === 0 || days.length === 0)) {
    throw new AppError('subscriptionFrequencies and subscriptionPlanDays must be non-empty', 400);
  }

  const row = await productRepo.createProduct({
    name: input.name as string,
    unit: input.unit as string,
    price: (input.pricePaise ?? input.price) as number,
    description: (input.description as string | null | undefined) ?? null,
    allow_subscription: allowSub,
    allow_one_time: allowOne,
    subscription_frequencies: freqs,
    subscription_plan_days: days,
    active: (input.active as boolean | undefined) ?? true,
    image_url: (input.imageUrl ?? input.image_url ?? null) as string | null,
    category: input.category as string,
    is_featured: (input.isFeatured ?? input.is_featured ?? false) as boolean,
  });

  return productRepo.toProductDto(row);
}

export async function updateProduct(id: string, input: Record<string, unknown>) {
  const existing = await productRepo.findProductById(id);
  if (!existing) {
    throw new AppError('Product not found', 404);
  }

  const allowSub = (input.allowSubscription ?? input.allow_subscription ?? existing.allow_subscription) as boolean;
  const allowOne = (input.allowOneTime ?? input.allow_one_time ?? existing.allow_one_time) as boolean;
  const freqs = (input.subscriptionFrequencies ?? input.subscription_frequencies ?? existing.subscription_frequencies) as string[];
  const days = (input.subscriptionPlanDays ?? input.subscription_plan_days ?? existing.subscription_plan_days) as number[];

  if (!allowSub && !allowOne) {
    throw new AppError('allowOneTime or allowSubscription must be true', 400);
  }
  if (allowSub && (freqs.length === 0 || days.length === 0)) {
    throw new AppError('subscriptionFrequencies and subscriptionPlanDays must be non-empty', 400);
  }

  const updated = await productRepo.updateProduct(id, {
    name: input.name as string | undefined,
    unit: input.unit as string | undefined,
    price: (input.pricePaise ?? input.price) as number | undefined,
    description: input.description as string | null | undefined,
    allow_subscription: allowSub,
    allow_one_time: allowOne,
    subscription_frequencies: freqs,
    subscription_plan_days: days,
    active: input.active as boolean | undefined,
    image_url: (input.imageUrl ?? input.image_url) as string | null | undefined,
    category: input.category as string | undefined,
    is_featured: (input.isFeatured ?? input.is_featured) as boolean | undefined,
  });

  return productRepo.toProductDto(updated!);
}
