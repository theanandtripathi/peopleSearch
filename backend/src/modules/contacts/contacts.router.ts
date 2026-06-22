import { Router } from 'express';
import { ContactsController } from './contacts.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validate.middleware';
import { FilterContactsSchema, EnrichLinkedinSchema } from './contacts.dto';
import { subscriptionGuard } from '@/modules/payment/middleware/subscription.guard';

const router = Router();
const controller = new ContactsController();

// Querying contacts requires active authentication, subscription status, and query validation
router.get('/', requireAuth, subscriptionGuard, validate(FilterContactsSchema, 'query'), controller.getContacts);
router.post('/enrich-linkedin', requireAuth, subscriptionGuard, validate(EnrichLinkedinSchema, 'body'), controller.enrichLinkedin);

export { router as contactsRouter };
