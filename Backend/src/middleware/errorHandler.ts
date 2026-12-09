import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errorResponse';
import { env } from '../config/env';

function defaultCodeForStatus(status: number): string {
  if (status === 400) return 'BAD_REQUEST';
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 413) return 'PAYLOAD_TOO_LARGE';
  if (status === 422) return 'UNPROCESSABLE_ENTITY';
  return 'INTERNAL_ERROR';
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code ?? defaultCodeForStatus(err.statusCode),
      ...(err.errors ? { errors: err.errors } : {}),
      ...(err.extra ?? {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  const bodyErr = err as { type?: string; status?: number };
  if (bodyErr.type === 'entity.too.large' || bodyErr.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'Request payload too large',
      code: 'PAYLOAD_TOO_LARGE',
    });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
      code: 'INVALID_JSON',
    });
  }

  const pgErr = err as { code?: string };
  if (pgErr.code === '22P02') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID or input format',
      code: 'INVALID_INPUT',
    });
  }
  if (pgErr.code === '23503') {
    return res.status(404).json({
      success: false,
      message: 'Referenced record not found',
      code: 'NOT_FOUND',
    });
  }
  if (pgErr.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'Duplicate record',
      code: 'DUPLICATE_RECORD',
    });
  }
  if (pgErr.code === '23514') {
    return res.status(400).json({
      success: false,
      message: 'Input violates data constraint',
      code: 'CONSTRAINT_VIOLATION',
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('Unhandled error:', err);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}
