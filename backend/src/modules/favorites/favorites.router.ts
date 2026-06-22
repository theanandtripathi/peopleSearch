import { Router } from 'express';
import { FavoritesController } from './favorites.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validate.middleware';
import { ToggleFavoriteSchema } from './favorites.dto';

const router = Router();
const controller = new FavoritesController();

router.get('/', requireAuth, controller.list);
router.post('/', requireAuth, validate(ToggleFavoriteSchema), controller.create);
router.delete('/:contactId', requireAuth, controller.delete);

export { router as favoritesRouter };
