import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ForbiddenError } from '@/common/errors/app.error';
import { env } from '@/config/env';
import { logger } from '@/config/logger';

// Extend the Express Request user payload
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        plan: string;
        role: string;
      };
    }
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Authentication token is missing or invalid'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub: string;
      email: string;
      plan: string;
      role: string;
    };

    if (payload.role !== 'ADMIN') {
      return next(new ForbiddenError('Access denied: Administrator permissions required'));
    }

    req.user = {
      id: payload.sub,
      email: payload.email,
      plan: payload.plan,
      role: payload.role,
    };

    next();
  } catch (error) {
    logger.warn('JWT verification failed in requireAdmin middleware', {
      error: error instanceof Error ? error.message : String(error),
    });
    next(new UnauthorizedError('Authentication token is missing or invalid'));
  }
}
