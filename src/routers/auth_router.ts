import { Router } from 'express';
import { AuthController } from '../controllers/auth_controller';
import { validate } from '../middleware/validate_middleware';
import { registerSchema, loginSchema } from '../validation/auth_validation';

const router = Router();
const authController = new AuthController();

// Mounted at /api/v1/logbook/auth in app.ts
router.post('/register', validate(registerSchema), authController.register);
// POST, not GET: the password goes in the body, never in the URL (URLs end up in logs and history)
router.post('/login', validate(loginSchema), authController.login);

export default router;
