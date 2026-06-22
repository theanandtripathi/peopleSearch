import { Request, Response, NextFunction } from 'express';
import { SubscriptionRepository } from '../repositories/subscription.repository';

const subRepo = new SubscriptionRepository();

export function entitlementGuard(featureKey: string) {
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

      const sub = await subRepo.findByUserId(req.user.id);
      if (!sub || (sub.status !== 'ACTIVE' && sub.status !== 'TRIALING')) {
        res.status(402).json({
          success: false,
          error: {
            code: 'SUBSCRIPTION_REQUIRED',
            message: 'An active subscription is required to access this feature.'
          }
        });
        return;
      }

      const feature = sub.plan.features.find(f => f.key === featureKey);
      if (!feature || feature.value === 'false') {
        res.status(403).json({
          success: false,
          error: {
            code: 'ENTITLEMENT_RESTRICTED',
            message: `Your current plan does not entitle you to use feature: ${featureKey}`
          }
        });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
