import { Router } from 'express';
import { AuthController } from './auth.controller';
import { validate } from '@/middleware/validate.middleware';
import { RegisterSchema, LoginSchema, RefreshTokenSchema, GoogleAuthSchema } from './auth.dto';

const router = Router();
const controller = new AuthController();

router.post('/register', validate(RegisterSchema), controller.register);
router.post('/login', validate(LoginSchema), controller.login);
router.post('/refresh', validate(RefreshTokenSchema), controller.refresh);
router.post('/google', validate(GoogleAuthSchema), controller.googleAuth);

export { router as authRouter };
