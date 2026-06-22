import { CouponRepository } from '../repositories/coupon.repository';
import { PlanRepository } from '../repositories/plan.repository';

export class CouponService {
  private couponRepo = new CouponRepository();
  private planRepo = new PlanRepository();

  async validateCoupon(code: string, planId?: string) {
    const coupon = await this.couponRepo.findByCode(code);
    if (!coupon) {
      return { valid: false, error: 'Coupon not found' };
    }

    if (!coupon.isActive) {
      return { valid: false, error: 'Coupon is inactive' };
    }

    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return { valid: false, error: 'Coupon has expired' };
    }

    if (coupon.maxRedemptions && coupon.timesRedeemed >= coupon.maxRedemptions) {
      return { valid: false, error: 'Coupon redemption limit reached' };
    }

    let discountedPrice: string | null = null;

    if (planId) {
      const plan = await this.planRepo.findById(planId);
      if (plan) {
        const basePrice = plan.billingInterval === 'YEARLY' ? Number(plan.priceYearly) : Number(plan.priceMonthly);
        
        let finalPrice = basePrice;
        if (coupon.discountType === 'PERCENTAGE') {
          finalPrice = basePrice * (1 - Number(coupon.discountValue) / 100);
        } else if (coupon.discountType === 'FIXED_AMOUNT') {
          finalPrice = Math.max(0, basePrice - Number(coupon.discountValue));
        }
        discountedPrice = finalPrice.toFixed(2);
      }
    }

    return {
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue.toString(),
        expiresAt: coupon.expiresAt
      },
      discountedPrice
    };
  }

  async redeemCoupon(code: string, userId: string, subscriptionId?: string) {
    const validation = await this.validateCoupon(code);
    if (!validation.valid || !validation.coupon) {
      throw new Error(validation.error || 'Invalid coupon code');
    }

    const couponId = validation.coupon.id;
    
    const existingRedemption = await this.couponRepo.findRedemption(userId, couponId);
    if (existingRedemption) {
      throw new Error('You have already redeemed this coupon');
    }

    await this.couponRepo.incrementRedemptionCount(couponId);
    await this.couponRepo.recordRedemption(couponId, userId, subscriptionId);

    return { success: true };
  }
}
