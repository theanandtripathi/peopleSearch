import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '@/common/errors/app.error';
import { env } from '@/config/env';
import { logger } from '@/config/logger';

// Extend Express Request interface to include the authenticated user payload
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

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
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

    req.user = {
      id: payload.sub,
      email: payload.email,
      plan: payload.plan,
      role: payload.role,
    };

    next();
  } catch (error) {
    logger.warn('JWT verification failed in requireAuth middleware', {
      error: error instanceof Error ? error.message : String(error),
    });
    next(new UnauthorizedError('Authentication token is missing or invalid'));
  }
}
