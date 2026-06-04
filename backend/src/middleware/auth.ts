import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, JwtPayload } from '../utils/jwt';
import { AppError } from './errorHandler';

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export const authenticate = (req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) throw new AppError(401, 'No token provided');
    req.user = verifyAccessToken(authHeader.split(' ')[1]);
    next();
  } catch (err) {
    next(err instanceof AppError ? err : new AppError(401, 'Invalid or expired token'));
  }
};

export const requireRole = (role: 'landlord' | 'tenant') =>
  (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (req.user?.role !== role) return next(new AppError(403, 'Access denied'));
    next();
  };
