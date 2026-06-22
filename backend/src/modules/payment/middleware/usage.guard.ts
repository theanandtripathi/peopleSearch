import { Request, Response, NextFunction } from 'express';
import { UsageService, UsageLimitError } from '../services/usage.service';

const usageService = new UsageService();

export function usageGuard(featureKey: string, cost = 1) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required'
          }
        });
        return;
      }

      try {
        await usageService.checkLimit(req.user.id, featureKey, cost);
        next();
      } catch (err) {
        if (err instanceof UsageLimitError) {
          res.status(429).json({
            success: false,
            error: {
              code: 'USAGE_LIMIT_EXCEEDED',
              message: err.message,
              featureKey: err.featureKey,
              limit: err.limit
            }
          });
          return;
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  };
}
