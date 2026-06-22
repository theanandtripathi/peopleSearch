import { prisma } from '@/config/database';
import { Subscription, Plan, PlanFeature, SubscriptionStatus } from '@prisma/client';

export class SubscriptionRepository {
  async findByUserId(userId: string): Promise<(Subscription & { plan: Plan & { features: PlanFeature[] } }) | null> {
    return prisma.subscription.findFirst({
      where: { userId, deletedAt: null },
      include: {
        plan: {
          include: { features: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    }) as any;
  }

  async findByProviderSubscriptionId(providerSubscriptionId: string): Promise<Subscription | null> {
    return prisma.subscription.findUnique({
      where: { providerSubscriptionId }
    });
  }

  async upsert(data: {
    userId: string;
    planId: string;
    status: SubscriptionStatus;
    providerSubscriptionId: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd?: boolean;
    canceledAt?: Date | null;
    trialStart?: Date | null;
    trialEnd?: Date | null;
  }): Promise<Subscription> {
    return prisma.subscription.upsert({
      where: { providerSubscriptionId: data.providerSubscriptionId },
      update: {
        status: data.status,
        planId: data.planId,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false,
        canceledAt: data.canceledAt,
        trialStart: data.trialStart,
        trialEnd: data.trialEnd,
        deletedAt: null
      },
      create: data
    });
  }

  async updateStatus(id: string, status: SubscriptionStatus): Promise<Subscription> {
    return prisma.subscription.update({
      where: { id },
      data: { status }
    });
  }

  async cancel(id: string, cancelAtPeriodEnd: boolean, canceledAt: Date): Promise<Subscription> {
    return prisma.subscription.update({
      where: { id },
      data: {
        cancelAtPeriodEnd,
        canceledAt
      }
    });
  }
}
