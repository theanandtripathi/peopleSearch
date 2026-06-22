import { Router } from 'express';
import { CouponController } from '../controllers/coupon.controller';
import { requireAuth } from '@/middleware/auth.middleware';

const router = Router();
const controller = new CouponController();

router.post('/validate', requireAuth, controller.validate);
router.post('/apply', requireAuth, controller.apply);

export { router as couponRouter };
