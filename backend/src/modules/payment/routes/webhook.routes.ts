import { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller';
import { webhookGuard } from '../middleware/webhook.guard';

const router = Router();
const controller = new WebhookController();

router.post('/webhook', webhookGuard, controller.handleWebhook);

export { router as webhookRouter };
