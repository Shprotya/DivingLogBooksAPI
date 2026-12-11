import { Router } from 'express';
import { AuthController } from '../controllers/auth_controller';
import { validate } from '../middleware/validate_middleware';
import { registerSchema, loginSchema } from '../validation/auth_validation';
import { authenticateJWT } from '../middleware/auth_middleware';

const router = Router();
const authController = new AuthController();

// Mounted at /api/v1/logbook/auth in app.ts
router.post('/register', validate(registerSchema), authController.register);
// POST, not GET: the password goes in the body, never in the URL (URLs end up in logs and history)
router.post('/login', validate(loginSchema), authController.login);
// authenticateJWT runs first: no valid token -> 401, and the controller never runs
router.get('/me', authenticateJWT, authController.me);
// No authenticateJWT on these two: they use the refresh COOKIE, not the access token,
// which may already have expired (that's the whole reason to call /refresh)
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

export default router;
