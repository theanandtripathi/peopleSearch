import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { requireAuth } from '@/middleware/auth.middleware';

const router = Router();
const controller = new PaymentController();

router.post('/create-checkout', requireAuth, controller.createCheckout);
router.post('/verify', requireAuth, controller.verifyPayment);
router.get('/checkout-page', controller.serveCheckoutPage);
router.post('/create-portal', requireAuth, controller.createPortal);
router.get('/history', requireAuth, controller.getHistory);

export { router as paymentRouter };
