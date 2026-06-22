import { Router } from 'express';
import { PlanController } from '../controllers/plan.controller';

const router = Router();
const controller = new PlanController();

router.get('/', controller.getPlans);

export { router as planRouter };
