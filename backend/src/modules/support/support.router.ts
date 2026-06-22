import { Router } from 'express';
import { SupportController } from './support.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validate.middleware';
import { CreateSupportQuerySchema } from './support.dto';

const router = Router();
const controller = new SupportController();

router.post('/', requireAuth, validate(CreateSupportQuerySchema), controller.create);

export { router as supportRouter };
