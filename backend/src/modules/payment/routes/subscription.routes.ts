import { Router } from 'express';
import { SubscriptionController } from '../controllers/subscription.controller';
import { requireAuth } from '@/middleware/auth.middleware';

const router = Router();
const controller = new SubscriptionController();

router.get('/current', requireAuth, controller.getCurrent);
router.post('/validate', requireAuth, controller.validate);
router.post('/cancel', requireAuth, controller.cancel);
router.post('/resume', requireAuth, controller.resume);
router.post('/change-plan', requireAuth, controller.changePlan);

export { router as subscriptionRouter };
