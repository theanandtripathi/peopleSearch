import { prisma } from '@/config/database';
import { Plan, PlanFeature } from '@prisma/client';

export class PlanRepository {
  async findAllActive(): Promise<(Plan & { features: PlanFeature[] })[]> {
    return prisma.plan.findMany({
      include: { features: true },
      orderBy: { priceMonthly: 'asc' }
    });
  }

  async findBySlug(slug: string): Promise<(Plan & { features: PlanFeature[] }) | null> {
    return prisma.plan.findUnique({
      where: { slug },
      include: { features: true }
    });
  }

  async findById(id: string): Promise<(Plan & { features: PlanFeature[] }) | null> {
    return prisma.plan.findUnique({
      where: { id },
      include: { features: true }
    });
  }
}
