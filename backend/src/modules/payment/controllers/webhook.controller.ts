import { Request, Response, NextFunction } from 'express';
import { WebhookService } from '../services/webhook.service';

export class WebhookController {
  private webhookService = new WebhookService();

  handleWebhook = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = (req as any).stripeEvent;
      if (!event) {
        res.status(400).json({
          success: false,
          error: {
            code: 'BAD_REQUEST',
            message: 'Missing parsed event object.'
          }
        });
        return;
      }

      await this.webhookService.processEvent(event);
      
      res.status(200).json({ received: true });
    } catch (error) {
      next(error);
    }
  };
}
