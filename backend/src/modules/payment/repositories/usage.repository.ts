import { prisma } from '@/config/database';
import { UsageRecord, UsageEvent } from '@prisma/client';

export class UsageRepository {
  async findRecord(subscriptionId: string, featureKey: string, periodStart: Date): Promise<UsageRecord | null> {
    return prisma.usageRecord.findUnique({
      where: {
        subscriptionId_featureKey_periodStart: {
          subscriptionId,
          featureKey,
          periodStart
        }
      }
    });
  }

  async upsertRecord(data: {
    subscriptionId: string;
    featureKey: string;
    used: number;
    limit: number;
    periodStart: Date;
    periodEnd: Date;
  }): Promise<UsageRecord> {
    return prisma.usageRecord.upsert({
      where: {
        subscriptionId_featureKey_periodStart: {
          subscriptionId: data.subscriptionId,
          featureKey: data.featureKey,
          periodStart: data.periodStart
        }
      },
      update: {
        used: data.used,
        limit: data.limit,
        periodEnd: data.periodEnd
      },
      create: data
    });
  }

  async incrementRecord(subscriptionId: string, featureKey: string, periodStart: Date, incrementBy: number): Promise<UsageRecord> {
    return prisma.usageRecord.update({
      where: {
        subscriptionId_featureKey_periodStart: {
          subscriptionId,
          featureKey,
          periodStart
        }
      },
      data: {
        used: { increment: incrementBy }
      }
    });
  }

  async createEvent(data: {
    userId: string;
    featureKey: string;
    quantity: number;
    metadata?: any;
  }): Promise<UsageEvent> {
    return prisma.usageEvent.create({
      data
    });
  }

  async findRecordsForSubscription(subscriptionId: string): Promise<UsageRecord[]> {
    return prisma.usageRecord.findMany({
      where: { subscriptionId }
    });
  }
}
