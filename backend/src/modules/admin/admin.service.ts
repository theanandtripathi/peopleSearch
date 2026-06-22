import { prisma } from '@/config/database';
import { UserPlan, Role } from '@prisma/client';

export class AdminService {
  async getStats() {
    const [
      totalUsers,
      planDistribution,
      totalPaymentsAmount,
      unresolvedSupportCount,
      recentPayments,
    ] = await Promise.all([
      // Total active (non-soft-deleted) users
      prisma.user.count({
        where: { deletedAt: null },
      }),
      // Plan distribution
      prisma.user.groupBy({
        by: ['plan'],
        where: { deletedAt: null },
        _count: {
          id: true,
        },
      }),
      // Total successful payment volume
      prisma.payment.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: {
          amount: true,
        },
      }),
      // Unresolved support queries
      prisma.supportQuery.count({
        where: { resolved: false },
      }),
      // Recent payments
      prisma.payment.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              fullName: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const formattedPlanDist = {
      FREE: 0,
      PRO: 0,
      TEAM: 0,
      ENTERPRISE: 0,
    } as Record<UserPlan, number>;

    planDistribution.forEach((group) => {
      formattedPlanDist[group.plan] = group._count.id;
    });

    return {
      totalUsers,
      planDistribution: formattedPlanDist,
      totalSales: totalPaymentsAmount._sum.amount ? Number(totalPaymentsAmount._sum.amount) : 0,
      unresolvedSupportCount,
      recentPayments: recentPayments.map((p) => ({
        id: p.id,
        userEmail: p.user?.email || 'Unknown',
        userName: p.user?.fullName || 'Unknown',
        amount: Number(p.amount),
        currency: p.currency,
        status: p.status,
        type: p.type,
        createdAt: p.createdAt,
      })),
    };
  }

  async getUsers(search?: string, plan?: UserPlan) {
    const whereClause: any = {
      deletedAt: null,
    };

    if (search) {
      whereClause.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (plan) {
      whereClause.plan = plan;
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        role: true,
        plan: true,
        lookupsLimit: true,
        lookupsRemaining: true,
        isActive: true,
        lastLoginAt: true,
        lastIpAddress: true,
        createdAt: true,
      },
    });

    return users;
  }

  async updateUser(
    userId: string,
    data: {
      plan?: UserPlan;
      lookupsRemaining?: number;
      isActive?: boolean;
      role?: Role;
      fullName?: string;
    }
  ) {
    const updateData: any = {};
    if (data.plan !== undefined) updateData.plan = data.plan;
    if (data.lookupsRemaining !== undefined) updateData.lookupsRemaining = data.lookupsRemaining;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.fullName !== undefined) updateData.fullName = data.fullName;

    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    return user;
  }

  async deleteUser(userId: string) {
    // Soft delete implementation
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });
    return user;
  }

  async getSupportQueries(resolved?: boolean) {
    const whereClause: any = {};
    if (resolved !== undefined) {
      whereClause.resolved = resolved;
    }

    const queries = await prisma.supportQuery.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            fullName: true,
            plan: true,
          },
        },
      },
    });

    return queries.map((q) => ({
      id: q.id,
      userId: q.userId,
      email: q.email,
      subject: q.subject,
      message: q.message,
      resolved: q.resolved,
      createdAt: q.createdAt,
      userPlan: q.user?.plan || 'FREE',
      userName: q.user?.fullName || 'Guest',
    }));
  }

  async toggleSupportQuery(queryId: string, resolved: boolean) {
    const query = await prisma.supportQuery.update({
      where: { id: queryId },
      data: { resolved },
    });
    return query;
  }

  async deleteSupportQuery(queryId: string) {
    const query = await prisma.supportQuery.delete({
      where: { id: queryId },
    });
    return query;
  }

  // ── Plan CRUD operations ─────────────────────────────────────────────────────

  async getPlans() {
    return prisma.plan.findMany({
      include: { features: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPlan(data: {
    name: string;
    slug: string;
    priceMonthly: number;
    priceYearly: number;
    billingInterval: string;
    trialDays: number;
    maxContacts: number;
    maxAiRequests: number;
  }) {
    return prisma.$transaction(async (tx) => {
      const plan = await tx.plan.create({
        data: {
          name: data.name,
          slug: data.slug.toLowerCase(),
          priceMonthly: data.priceMonthly,
          priceYearly: data.priceYearly,
          billingInterval: data.billingInterval,
          trialDays: data.trialDays,
          maxContacts: data.maxContacts,
          maxAiRequests: data.maxAiRequests,
        },
      });

      // Default features seed for new plan
      const defaultFeatures = [
        { key: 'csv_export', value: 'true', label: 'CSV Export' },
        { key: 'priority_support', value: 'true', label: 'Priority Support' }
      ];

      for (const f of defaultFeatures) {
        await tx.planFeature.create({
          data: {
            planId: plan.id,
            key: f.key,
            value: f.value,
            label: f.label
          }
        });
      }

      return plan;
    });
  }

  async updatePlan(
    id: string,
    data: Partial<{
      name: string;
      priceMonthly: number;
      priceYearly: number;
      trialDays: number;
      maxContacts: number;
      maxAiRequests: number;
    }>
  ) {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.priceMonthly !== undefined) updateData.priceMonthly = data.priceMonthly;
    if (data.priceYearly !== undefined) updateData.priceYearly = data.priceYearly;
    if (data.trialDays !== undefined) updateData.trialDays = data.trialDays;
    if (data.maxContacts !== undefined) updateData.maxContacts = data.maxContacts;
    if (data.maxAiRequests !== undefined) updateData.maxAiRequests = data.maxAiRequests;

    return prisma.plan.update({
      where: { id },
      data: updateData,
    });
  }

  async deletePlan(id: string) {
    return prisma.plan.delete({
      where: { id },
    });
  }

  // ── Coupon CRUD operations ───────────────────────────────────────────────────

  async getCoupons() {
    return prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCoupon(data: {
    code: string;
    discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
    discountValue: number;
    expiresAt?: Date | null;
    maxRedemptions?: number | null;
    isActive?: boolean;
  }) {
    return prisma.coupon.create({
      data: {
        code: data.code.toUpperCase(),
        discountType: data.discountType,
        discountValue: data.discountValue,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        maxRedemptions: data.maxRedemptions || null,
        isActive: data.isActive ?? true,
      },
    });
  }

  async updateCoupon(
    id: string,
    data: Partial<{
      discountValue: number;
      expiresAt: Date | null;
      maxRedemptions: number | null;
      isActive: boolean;
    }>
  ) {
    const updateData: any = {};
    if (data.discountValue !== undefined) updateData.discountValue = data.discountValue;
    if (data.expiresAt !== undefined) updateData.expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    if (data.maxRedemptions !== undefined) updateData.maxRedemptions = data.maxRedemptions;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    return prisma.coupon.update({
      where: { id },
      data: updateData,
    });
  }

  async deleteCoupon(id: string) {
    return prisma.coupon.delete({
      where: { id },
    });
  }
}
