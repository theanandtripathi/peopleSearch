import { Request, Response, NextFunction } from 'express';
import { PlanRepository } from '../repositories/plan.repository';
import { ApiResponse } from '@/common/response/api-response';

export class PlanController {
  private planRepo = new PlanRepository();

  getPlans = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plans = await this.planRepo.findAllActive();
      
      const plansFormatted = plans.map(p => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        priceMonthly: p.priceMonthly.toString(),
        priceYearly: p.priceYearly.toString(),
        billingInterval: p.billingInterval,
        trialDays: p.trialDays,
        maxContacts: p.maxContacts,
        maxAiRequests: p.maxAiRequests,
        features: p.features.map(f => ({
          key: f.key,
          value: f.value,
          label: f.label
        }))
      }));

      res.status(200).json(ApiResponse.success({ plans: plansFormatted }));
    } catch (error) {
      next(error);
    }
  };
}
