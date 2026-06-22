import { Request, Response, NextFunction } from 'express';
import { SubscriptionService } from '../services/subscription.service';
import { ApiResponse } from '@/common/response/api-response';
import { prisma } from '@/config/database';

export class SubscriptionController {
  private subService = new SubscriptionService();

  getCurrent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const subscription = await this.subService.getCurrentSubscription(userId);
      res.status(200).json(ApiResponse.success({ subscription }));
    } catch (error) {
      next(error);
    }
  };

  validate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true, lookupsLimit: true, lookupsRemaining: true }
      });

      const sub = await this.subService.getCurrentSubscription(userId);
      const isActive = sub ? (sub.status === 'ACTIVE' || sub.status === 'TRIALING') : false;
      const plan = sub ? sub.plan.slug : 'free';
      
      const featuresFormatted: Record<string, boolean> = {};
      if (sub) {
        for (const f of sub.plan.features) {
          featuresFormatted[f.key] = f.value === 'true';
        }
      } else {
        featuresFormatted['csv_export'] = false;
        featuresFormatted['priority_support'] = false;
      }

      const limit = user ? user.lookupsLimit : 5;
      const remaining = user ? user.lookupsRemaining : 5;
      const used = Math.max(0, limit - remaining);

      const usageFormatted = {
        CONTACT_VIEW: {
          used,
          limit,
          remaining
        },
        APOLLO_REQUEST: {
          used,
          limit,
          remaining
        }
      };

      res.status(200).json(ApiResponse.success({
        isActive,
        plan,
        features: featuresFormatted,
        usage: usageFormatted
      }));
    } catch (error) {
      next(error);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const { cancelImmediately, reason } = req.body;
      const result = await this.subService.cancelSubscription(userId, cancelImmediately, reason);

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  resume = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const result = await this.subService.resumeSubscription(userId);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  changePlan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const { newPlanId, billingInterval } = req.body;
      const result = await this.subService.changePlan(userId, newPlanId, billingInterval);

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };
}
