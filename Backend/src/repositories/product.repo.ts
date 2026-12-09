import { query } from '../config/db';

export interface ProductRow {
  id: string;
  name: string;
  unit: string;
  price: number;
  description: string | null;
  allow_subscription: boolean;
  allow_one_time: boolean;
  subscription_frequencies: string[];
  subscription_plan_days: number[];
  active: boolean;
  image_url: string | null;
  category: string;
  is_featured: boolean;
  created_at: Date;
}

export function toProductDto(row: ProductRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    unit: row.unit,
    pricePaise: row.price,
    description: row.description,
    imageUrl: row.image_url,
    active: row.active,
    allowOneTime: row.allow_one_time,
    allowSubscription: row.allow_subscription,
    subscriptionFrequencies: row.subscription_frequencies,
    subscriptionPlanDays: row.subscription_plan_days,
    isFeatured: row.is_featured,
  };
}

export async function listProducts(filters: {
  activeOnly?: boolean;
  category?: string;
  featured?: boolean;
}): Promise<ProductRow[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.activeOnly) {
    conditions.push(`active = true`);
  }
  if (filters.category) {
    params.push(filters.category);
    conditions.push(`category = $${params.length}`);
  }
  if (filters.featured !== undefined) {
    params.push(filters.featured);
    conditions.push(`is_featured = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query<ProductRow>(
    `SELECT * FROM products ${where} ORDER BY is_featured DESC, name ASC`,
    params
  );
  return res.rows;
}

export async function findProductById(id: string): Promise<ProductRow | null> {
  const res = await query<ProductRow>(`SELECT * FROM products WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ?? null;
}

export async function createProduct(data: {
  name: string;
  unit: string;
  price: number;
  description?: string | null;
  allow_subscription: boolean;
  allow_one_time: boolean;
  subscription_frequencies?: string[];
  subscription_plan_days?: number[];
  active: boolean;
  image_url?: string | null;
  category: string;
  is_featured: boolean;
}): Promise<ProductRow> {
  const res = await query<ProductRow>(
    `INSERT INTO products (name, unit, price, description, allow_subscription, allow_one_time, subscription_frequencies, subscription_plan_days, active, image_url, category, is_featured)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      data.name,
      data.unit,
      data.price,
      data.description ?? null,
      data.allow_subscription,
      data.allow_one_time,
      data.subscription_frequencies ?? ['daily', 'alternate', 'weekdays'],
      data.subscription_plan_days ?? [7, 14, 28, 30],
      data.active,
      data.image_url ?? null,
      data.category,
      data.is_featured,
    ]
  );
  return res.rows[0];
}

export async function updateProduct(
  id: string,
  fields: Partial<Omit<ProductRow, 'id' | 'created_at'>>
): Promise<ProductRow | null> {
  const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return findProductById(id);

  const sets = entries.map(([k], idx) => `${k} = $${idx + 2}`);
  const params = [id, ...entries.map(([, v]) => v)];

  const res = await query<ProductRow>(
    `UPDATE products SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
    params
  );
  return res.rows[0] ?? null;
}
