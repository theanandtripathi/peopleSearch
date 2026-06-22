import { Request, Response, NextFunction } from 'express';
import { RazorpayProvider } from '../providers/razorpay/razorpay.provider';
import { razorpayConfig } from '../providers/razorpay/razorpay.config';
import { logger } from '@/config/logger';

const provider = new RazorpayProvider();

export function webhookGuard(req: Request, res: Response, next: NextFunction): void {
  const isMock = !razorpayConfig.webhookSecret || 
                 razorpayConfig.webhookSecret === 'your_webhook_secret_here';

  if (isMock) {
    logger.warn('RAZORPAY_WEBHOOK_SECRET not set. Skipping signature verification in webhookGuard.');
    try {
      const rawBody = (req as any).rawBody || req.body;
      const parsedBody = typeof rawBody === 'object' && !Buffer.isBuffer(rawBody) ? rawBody : JSON.parse(rawBody.toString());
      (req as any).stripeEvent = {
        id: parsedBody.id || parsedBody.event_id || `evt_mock_${Math.random().toString(36).substring(7)}`,
        type: parsedBody.type || parsedBody.event,
        data: parsedBody.data || parsedBody.payload
      };
    } catch (e) {
      (req as any).stripeEvent = {
        id: req.body?.id || req.body?.event_id || `evt_mock_${Math.random().toString(36).substring(7)}`,
        type: req.body?.type || req.body?.event,
        data: req.body?.data || req.body?.payload
      };
    }
    return next();
  }

  const sig = req.headers['x-razorpay-signature'];
  if (!sig) {
    res.status(400).json({
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: 'Missing x-razorpay-signature header'
      }
    });
    return;
  }

  try {
    const rawBody = (req as any).rawBody || req.body;
    const event = provider.constructEvent(rawBody, sig as string);
    
    (req as any).stripeEvent = event;
    next();
  } catch (err: any) {
    logger.warn('Razorpay webhook signature verification failed', { error: err.message });
    res.status(400).json({
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: `Webhook Error: ${err.message}`
      }
    });
  }
}
