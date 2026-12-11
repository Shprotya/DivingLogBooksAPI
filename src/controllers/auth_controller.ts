import { Request, Response } from 'express';
import { AuthService } from '../services/auth_service';

const authService = new AuthService();

// Same pattern as the other controllers: no try/catch,
// errors thrown by the service go to the global errorHandler.
export class AuthController {
    /**
     * @openapi
     * /auth/register:
     *   post:
     *     summary: Register a new user
     *     tags: [Auth]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/RegisterInput'
     *     responses:
     *       201:
     *         description: User created. The password hash is never returned.
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/PublicUser'
     *       400:
     *         description: Validation failed
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       409:
     *         description: A user with this email already exists
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    register = async (req: Request, res: Response): Promise<void> => {
        const { name, email, password } = req.body;
        const user = await authService.register(name, email, password);
        res.status(201).json(user);
    };

    /**
     * @openapi
     * /auth/login:
     *   post:
     *     summary: Log in and receive an access token (JWT)
     *     tags: [Auth]
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/LoginInput'
     *     responses:
     *       200:
     *         description: 'Logged in. Send the token in the header Authorization: Bearer <token>'
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/TokenResponse'
     *       400:
     *         description: Validation failed
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       401:
     *         description: Invalid email or password
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    login = async (req: Request, res: Response): Promise<void> => {
        const { email, password } = req.body;
        const token = await authService.login(email, password);
        res.status(200).json({ token });
    };

    /**
     * @openapi
     * /auth/me:
     *   get:
     *     summary: Get the logged-in user
     *     tags: [Auth]
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: The user the token belongs to
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/PublicUser'
     *       401:
     *         description: Missing, invalid or expired token, or the user no longer exists
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    me = async (req: Request, res: Response): Promise<void> => {
        // req.user was set by authenticateJWT. The ! tells TypeScript we know it ran first.
        const user = await authService.getUserById(req.user!.sub);
        res.status(200).json(user);
    };
}
