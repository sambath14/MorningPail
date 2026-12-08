import { query } from '../config/db';

export interface ProductRow {
  id: string;
  name: string;
  unit: string;
  price: number;
  allow_subscription: boolean;
  allow_one_time: boolean;
  active: boolean;
  image_url: string | null;
  category: string;
  is_featured: boolean;
  created_at: Date;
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
  allow_subscription: boolean;
  allow_one_time: boolean;
  active: boolean;
  image_url?: string | null;
  category: string;
  is_featured: boolean;
}): Promise<ProductRow> {
  const res = await query<ProductRow>(
    `INSERT INTO products (name, unit, price, allow_subscription, allow_one_time, active, image_url, category, is_featured)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      data.name,
      data.unit,
      data.price,
      data.allow_subscription,
      data.allow_one_time,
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
