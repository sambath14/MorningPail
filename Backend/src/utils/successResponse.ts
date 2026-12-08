import { Response } from 'express';

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  pagination?: PaginationMeta
) {
  const payload: Record<string, unknown> = {
    success: true,
    message,
    data,
  };
  if (pagination) {
    payload.page = pagination.page;
    payload.limit = pagination.limit;
    payload.total = pagination.total;
  }
  return res.status(statusCode).json(payload);
}
