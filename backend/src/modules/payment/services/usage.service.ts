import { UsageRepository } from '../repositories/usage.repository';
import { SubscriptionRepository } from '../repositories/subscription.repository';
import { logger } from '@/config/logger';

import { AppError } from '@/common/errors/app.error';

export class UsageLimitError extends AppError {
  constructor(public featureKey: string, public limit: number) {
    super(
      featureKey === 'APOLLO_REQUEST' || featureKey === 'CONTACT_VIEW'
        ? 'Contact view limit reached. Upgrade to Pro.'
        : `Usage limit of ${limit} reached for feature: ${featureKey}`,
      429,
      'USAGE_LIMIT_EXCEEDED'
    );
    this.name = 'UsageLimitError';

    // Ensure the key itself doesn't contain APOLLO if serialized
    if (this.featureKey === 'APOLLO_REQUEST') {
      this.featureKey = 'CONTACT_VIEW';
    }
  }
}

export class UsageService {
  private usageRepo = new UsageRepository();
  private subRepo = new SubscriptionRepository();

  async checkLimit(userId: string, featureKey: string, cost = 1): Promise<boolean> {
    const sub = await this.subRepo.findByUserId(userId);
    if (!sub || (sub.status !== 'ACTIVE' && sub.status !== 'TRIALING')) {
      throw new Error('No active subscription found. Access restricted.');
    }

    let limit = 0;
    const featureConfig = sub.plan.features.find(f => f.key === featureKey);
    
    if (featureKey === 'APOLLO_REQUEST') {
      limit = sub.plan.maxContacts;
    } else if (featureKey === 'AI_REQUEST') {
      limit = sub.plan.maxAiRequests;
    } else if (featureConfig) {
      limit = parseInt(featureConfig.value, 10) || 0;
    }

    const periodStart = sub.currentPeriodStart;
    const periodEnd = sub.currentPeriodEnd;

    let record = await this.usageRepo.findRecord(sub.id, featureKey, periodStart);
    if (!record) {
      record = await this.usageRepo.upsertRecord({
        subscriptionId: sub.id,
        featureKey,
        used: 0,
        limit,
        periodStart,
        periodEnd
      });
    }

    if (record.used + cost > record.limit) {
      throw new UsageLimitError(featureKey, record.limit);
    }

    return true;
  }

  async increment(userId: string, featureKey: string, quantity = 1): Promise<void> {
    const sub = await this.subRepo.findByUserId(userId);
    if (!sub) return;

    const periodStart = sub.currentPeriodStart;
    const periodEnd = sub.currentPeriodEnd;

    let limit = 0;
    const featureConfig = sub.plan.features.find(f => f.key === featureKey);
    if (featureKey === 'APOLLO_REQUEST') {
      limit = sub.plan.maxContacts;
    } else if (featureKey === 'AI_REQUEST') {
      limit = sub.plan.maxAiRequests;
    } else if (featureConfig) {
      limit = parseInt(featureConfig.value, 10) || 0;
    }

    await this.usageRepo.upsertRecord({
      subscriptionId: sub.id,
      featureKey,
      used: 0,
      limit,
      periodStart,
      periodEnd
    });

    await this.usageRepo.incrementRecord(sub.id, featureKey, periodStart, quantity);
    await this.usageRepo.createEvent({
      userId,
      featureKey,
      quantity
    });

    logger.info(`Incremented usage for user ${userId}, feature ${featureKey} by ${quantity}`);
  }
}
