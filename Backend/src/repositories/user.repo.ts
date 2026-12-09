import { query } from '../config/db';

export interface UserRow {
  id: string;
  role: 'customer' | 'rider' | 'admin';
  name: string;
  phone: string | null;
  email: string | null;
  password_hash: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  delivery_instructions: string | null;
  location_confirmed: boolean;
  assigned_rider_id: string | null;
  active: boolean;
  created_at: Date;
}

export function toUserDto(user: UserRow) {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone ?? null,
    email: user.email ?? null,
    address: user.address ?? null,
    lat: user.lat ?? null,
    lng: user.lng ?? null,
    deliveryInstructions: user.delivery_instructions ?? null,
    locationConfirmed: Boolean(
      user.location_confirmed || (user.address !== null && user.lat !== null && user.lng !== null)
    ),
  };
}

export async function findAdminByEmail(email: string): Promise<UserRow | null> {
  const res = await query<UserRow>(
    `SELECT * FROM users WHERE email = $1 AND role = 'admin' LIMIT 1`,
    [email]
  );
  return res.rows[0] ?? null;
}

export async function findUserByPhoneAndRole(
  phone: string,
  role: 'customer' | 'rider'
): Promise<UserRow | null> {
  const res = await query<UserRow>(
    `SELECT * FROM users WHERE phone = $1 AND role = $2 LIMIT 1`,
    [phone, role]
  );
  return res.rows[0] ?? null;
}

export async function findUserById(id: string): Promise<UserRow | null> {
  const res = await query<UserRow>(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ?? null;
}

export async function createCustomer(phone: string, name?: string): Promise<UserRow> {
  const res = await query<UserRow>(
    `INSERT INTO users (role, name, phone)
     VALUES ('customer', $1, $2)
     RETURNING *`,
    [name || `Customer ${phone.slice(-4)}`, phone]
  );
  return res.rows[0];
}

export async function createRider(name: string, phone: string): Promise<UserRow> {
  const res = await query<UserRow>(
    `INSERT INTO users (role, name, phone)
     VALUES ('rider', $1, $2)
     RETURNING *`,
    [name, phone]
  );
  return res.rows[0];
}
