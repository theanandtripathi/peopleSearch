import { prisma } from '@/config/database';
import { Coupon, CouponRedemption } from '@prisma/client';

export class CouponRepository {
  async findByCode(code: string): Promise<Coupon | null> {
    return prisma.coupon.findUnique({
      where: { code }
    });
  }

  async incrementRedemptionCount(id: string): Promise<Coupon> {
    return prisma.coupon.update({
      where: { id },
      data: {
        timesRedeemed: { increment: 1 }
      }
    });
  }

  async recordRedemption(couponId: string, userId: string, subscriptionId?: string): Promise<CouponRedemption> {
    return prisma.couponRedemption.upsert({
      where: {
        userId_couponId: { userId, couponId }
      },
      update: {
        subscriptionId
      },
      create: {
        couponId,
        userId,
        subscriptionId
      }
    });
  }

  async findRedemption(userId: string, couponId: string): Promise<CouponRedemption | null> {
    return prisma.couponRedemption.findUnique({
      where: {
        userId_couponId: { userId, couponId }
      }
    });
  }
}
