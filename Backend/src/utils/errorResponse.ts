export class AppError extends Error {
  statusCode: number;
  code?: string;
  errors?: unknown;
  extra?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 400,
    errors?: unknown,
    code?: string,
    extra?: Record<string, unknown>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.extra = extra;
    Error.captureStackTrace(this, this.constructor);
  }
}
