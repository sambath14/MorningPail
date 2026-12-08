import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errorResponse';
import { TokenPayload } from '../utils/generateToken';

export function authorize(...roles: TokenPayload['role'][]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Forbidden: insufficient permissions', 403));
    }
    next();
  };
}
