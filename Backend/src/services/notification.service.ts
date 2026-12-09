import { query } from '../config/db';
import { AppError } from '../utils/errorResponse';

export async function createNotification(
  userId: string,
  title: string,
  body: string,
  type = 'info'
) {
  await query(
    `INSERT INTO notifications (user_id, title, body, type) VALUES ($1, $2, $3, $4)`,
    [userId, title, body, type]
  );
}

export async function listNotifications(userId: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  const [rowsRes, countRes, unreadRes] = await Promise.all([
    query<{
      id: string;
      title: string;
      body: string;
      type: string;
      read_at: Date | string | null;
      created_at: Date | string;
    }>(
      `SELECT id, title, body, type, read_at, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY (read_at IS NULL) DESC, created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1`, [
      userId,
    ]),
    query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL`,
      [userId]
    ),
  ]);

  return {
    items: rowsRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      type: r.type,
      isRead: r.read_at !== null,
      readAt: r.read_at ? new Date(r.read_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
      data: null,
    })),
    total: Number(countRes.rows[0]?.count ?? 0),
    unreadCount: Number(unreadRes.rows[0]?.count ?? 0),
    page,
    limit,
  };
}

export async function markNotificationsRead(userId: string, input: { id?: string; all?: boolean }) {
  if (input.all) {
    const res = await query(
      `UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`,
      [userId]
    );
    return { updatedCount: res.rowCount ?? 0 };
  }
  if (input.id) {
    const res = await query<{ id: string }>(
      `UPDATE notifications SET read_at = COALESCE(read_at, now())
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [input.id, userId]
    );
    if (res.rows.length === 0) {
      throw new AppError('Notification not found', 404);
    }
    return { updatedCount: res.rows.length };
  }
  throw new AppError('Either id or all: true is required', 400, undefined, 'VALIDATION_ERROR');
}
