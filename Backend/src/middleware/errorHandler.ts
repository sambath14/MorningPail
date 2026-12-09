import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errorResponse';
import { env } from '../config/env';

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
      ...(err.code ? { code: err.code } : {}),
      ...(err.errors ? { errors: err.errors } : {}),
      ...(err.extra ?? {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
    });
  }

  // Handle Postgres error codes cleanly instead of crashing with 500
  const pgErr = err as { code?: string; detail?: string };
  if (pgErr.code === '22P02') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID or input format',
    });
  }
  if (pgErr.code === '23503') {
    return res.status(404).json({
      success: false,
      message: 'Referenced record not found',
    });
  }
  if (pgErr.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'Duplicate record',
    });
  }
  if (pgErr.code === '23514') {
    return res.status(400).json({
      success: false,
      message: 'Input violates data constraint',
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('Unhandled error:', err);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}
