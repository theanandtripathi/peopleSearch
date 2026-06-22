import { Request, Response, NextFunction } from 'express';
import { CouponService } from '../services/coupon.service';
import { ApiResponse } from '@/common/response/api-response';

export class CouponController {
  private couponService = new CouponService();

  validate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { code, planId } = req.body;
      const result = await this.couponService.validateCoupon(code, planId);

      if (!result.valid) {
        res.status(400).json(ApiResponse.error('INVALID_COUPON', result.error || 'Coupon code is invalid'));
        return;
      }

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  apply = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const { code, subscriptionId } = req.body;
      const result = await this.couponService.redeemCoupon(code, userId, subscriptionId);

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };
}
