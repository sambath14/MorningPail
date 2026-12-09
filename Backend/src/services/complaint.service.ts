import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';

export async function createComplaint(
  userId: string,
  role: 'customer' | 'rider',
  input: { type: string; text: string; photoBase64?: string | null }
) {
  if (input.photoBase64) {
    const raw = input.photoBase64.replace(/^data:image\/(jpeg|jpg|png);base64,/, '');
    if (Buffer.from(raw, 'base64').length > 1.5 * 1024 * 1024) {
      throw new AppError('Complaint photo exceeds 1.5MB limit', 413, undefined, 'PAYLOAD_TOO_LARGE');
    }
  }

  const res = await query<{
    id: string;
    type: string;
    text: string;
    photo_base64: string | null;
    status: string;
    created_at: Date;
  }>(
    `INSERT INTO complaints (user_id, role, type, text, photo_base64)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, type, text, photo_base64, status, created_at`,
    [userId, role, input.type, input.text, input.photoBase64 ?? null]
  );

  const r = res.rows[0];
  return {
    id: r.id,
    type: r.type,
    text: r.text,
    photoBase64: r.photo_base64 ?? null,
    status: r.status,
    createdAt: r.created_at.toISOString(),
  };
}

export async function listMyComplaints(userId: string) {
  const res = await query<{
    id: string;
    type: string;
    text: string;
    photo_base64: string | null;
    status: string;
    created_at: Date;
  }>(
    `SELECT id, type, text, photo_base64, status, created_at
     FROM complaints WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );

  return res.rows.map((r) => ({
    id: r.id,
    type: r.type,
    text: r.text,
    photoBase64: r.photo_base64 ?? null,
    status: r.status,
    createdAt: r.created_at.toISOString(),
  }));
}
