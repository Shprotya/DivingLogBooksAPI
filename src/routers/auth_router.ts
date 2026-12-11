import { Router } from 'express';
import { AuthController } from '../controllers/auth_controller';
import { validate } from '../middleware/validate_middleware';
import { registerSchema } from '../validation/auth_validation';

const router = Router();
const authController = new AuthController();

// Mounted at /api/v1/logbook/auth in app.ts
router.post('/register', validate(registerSchema), authController.register);

export default router;
