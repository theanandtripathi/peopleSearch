import { Router } from 'express';
import { AdminController } from './admin.controller';

const router = Router();
const controller = new AdminController();

router.get('/stats', controller.getStats);
router.get('/users', controller.getUsers);
router.patch('/users/:id', controller.updateUser);
router.delete('/users/:id', controller.deleteUser);
router.get('/support', controller.getSupportQueries);
router.patch('/support/:id', controller.toggleSupportQuery);
router.delete('/support/:id', controller.deleteSupportQuery);

// Plans CRUD
router.get('/plans', controller.getPlans);
router.post('/plans', controller.createPlan);
router.patch('/plans/:id', controller.updatePlan);
router.delete('/plans/:id', controller.deletePlan);

// Coupons CRUD
router.get('/coupons', controller.getCoupons);
router.post('/coupons', controller.createCoupon);
router.patch('/coupons/:id', controller.updateCoupon);
router.delete('/coupons/:id', controller.deleteCoupon);

export { router as adminRouter };
