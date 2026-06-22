import { SubscriptionRepository } from '../repositories/subscription.repository';
import { PlanRepository } from '../repositories/plan.repository';
import { RazorpayProvider } from '../providers/razorpay/razorpay.provider';
import { UsageRepository } from '../repositories/usage.repository';
import { razorpayConfig } from '../providers/razorpay/razorpay.config';
import { logger } from '@/config/logger';
import { SubscriptionStatus } from '@prisma/client';

const provider = new RazorpayProvider();

export class SubscriptionService {
  private subRepo = new SubscriptionRepository();
  private planRepo = new PlanRepository();
  private usageRepo = new UsageRepository();

  async getCurrentSubscription(userId: string) {
    const sub = await this.subRepo.findByUserId(userId);
    if (!sub) {
      return null;
    }

    const usageRecords = await this.usageRepo.findRecordsForSubscription(sub.id);
    const usageFormatted: Record<string, { used: number; limit: number }> = {};
    for (const r of usageRecords) {
      usageFormatted[r.featureKey] = {
        used: r.used,
        limit: r.limit
      };
    }

    return {
      id: sub.id,
      status: sub.status,
      currentPeriodEnd: sub.currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
      plan: {
        id: sub.plan.id,
        name: sub.plan.name,
        slug: sub.plan.slug,
        maxContacts: sub.plan.maxContacts,
        features: sub.plan.features.map(f => ({
          key: f.key,
          value: f.value,
          label: f.label
        }))
      },
      usage: usageFormatted
    };
  }

  async cancelSubscription(userId: string, cancelImmediately = false, reason?: string) {
    const sub = await this.subRepo.findByUserId(userId);
    if (!sub || !sub.providerSubscriptionId) {
      throw new Error('No active provider subscription found for this user.');
    }

    await provider.cancelSubscription(sub.providerSubscriptionId, { atPeriodEnd: !cancelImmediately });

    if (cancelImmediately) {
      await this.subRepo.updateStatus(sub.id, 'CANCELED');
    } else {
      await this.subRepo.cancel(sub.id, true, new Date());
    }

    logger.info(`Subscription cancelled for user ${userId}, immediately=${cancelImmediately}, reason=${reason}`);
    return this.getCurrentSubscription(userId);
  }

  async resumeSubscription(userId: string) {
    const sub = await this.subRepo.findByUserId(userId);
    if (!sub || !sub.providerSubscriptionId) {
      throw new Error('No active provider subscription found for this user.');
    }

    const updatedProviderSub = await provider.resumeSubscription(sub.providerSubscriptionId);
    await this.subRepo.upsert({
      userId,
      planId: sub.planId,
      status: updatedProviderSub.status as SubscriptionStatus,
      providerSubscriptionId: sub.providerSubscriptionId,
      currentPeriodStart: updatedProviderSub.currentPeriodStart,
      currentPeriodEnd: updatedProviderSub.currentPeriodEnd,
      cancelAtPeriodEnd: false,
      canceledAt: null
    });

    logger.info(`Subscription resumed for user ${userId}`);
    return this.getCurrentSubscription(userId);
  }

  async changePlan(userId: string, newPlanId: string, _billingInterval: 'MONTHLY' | 'YEARLY') {
    const sub = await this.subRepo.findByUserId(userId);
    if (!sub || !sub.providerSubscriptionId) {
      throw new Error('No active provider subscription found for this user.');
    }

    const newPlan = await this.planRepo.findById(newPlanId);
    if (!newPlan) {
      throw new Error('Plan not found.');
    }

    const priceId = razorpayConfig.priceMap[newPlan.slug];
    if (!priceId) {
      throw new Error(`No Razorpay Plan configured for plan slug: ${newPlan.slug}`);
    }

    const updatedProviderSub = await provider.changePlan(sub.providerSubscriptionId, priceId);
    await this.subRepo.upsert({
      userId,
      planId: newPlan.id,
      status: updatedProviderSub.status as SubscriptionStatus,
      providerSubscriptionId: sub.providerSubscriptionId,
      currentPeriodStart: updatedProviderSub.currentPeriodStart,
      currentPeriodEnd: updatedProviderSub.currentPeriodEnd,
      cancelAtPeriodEnd: false,
      canceledAt: null
    });

    logger.info(`Subscription plan changed for user ${userId} to ${newPlan.slug}`);
    return this.getCurrentSubscription(userId);
  }
}
