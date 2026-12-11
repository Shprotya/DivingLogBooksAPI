import { Request, Response, CookieOptions } from 'express';
import { AuthService } from '../services/auth_service';
import { API_PREFIX, env } from '../config/env';
import { UnauthorizedError } from '../utils/apperrors';

const authService = new AuthService();

export const REFRESH_COOKIE = 'refreshToken';

export const refreshCookieOptions: CookieOptions = {
    httpOnly: true,                          // JavaScript in the page can't read it (protects against XSS)
    secure: env.nodeEnv === 'production',    // HTTPS only in production; localhost is plain http
    sameSite: 'strict',                      // only sent from our own site (localhost:4200 -> :5000 is the same site)
    path: `${API_PREFIX}/auth`,              // only sent to /api/v1/logbook/auth/..., never to /sites or /dives
    maxAge: env.refreshTokenMs,              // the browser deletes it after this long
};

// clearCookie needs the same options (especially path), but without maxAge
const { maxAge: _maxAge, ...clearCookieOptions } = refreshCookieOptions;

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
     *         description: 'Logged in. Returns the access token in the body and sets the refreshToken httpOnly cookie (Set-Cookie header).'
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
        const { accessToken, refreshToken } = await authService.login(email, password);

        // res.cookie doesn't send anything yet: it adds a Set-Cookie header to this response
        res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
        res.status(200).json({ token: accessToken });
    };

    /**
     * @openapi
     * /auth/refresh:
     *   post:
     *     summary: Get a new access token using the refreshToken cookie
     *     description: 'The refresh token is rotated: the old one stops working and a new cookie is set. No Authorization header needed (the access token may already have expired).'
     *     tags: [Auth]
     *     responses:
     *       200:
     *         description: New access token in the body, new refreshToken cookie in Set-Cookie
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/TokenResponse'
     *       401:
     *         description: No refresh cookie, or it is invalid, already used or expired. The cookie is cleared.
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
    refresh = async (req: Request, res: Response): Promise<void> => {
        // cookie-parser put the browser's cookies on req.cookies
        const oldToken = req.cookies?.[REFRESH_COOKIE];
        if (!oldToken) throw new UnauthorizedError('No refresh token');

        // The one try/catch in a controller: if the token is no good, tell the browser
        // to delete the cookie as well, then pass the same error on to errorHandler
        try {
            const { accessToken, refreshToken } = await authService.refresh(oldToken);
            res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);
            res.status(200).json({ token: accessToken });
        } catch (error) {
            res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
            throw error;
        }
    };

    /**
     * @openapi
     * /auth/logout:
     *   post:
     *     summary: Log out and cancel the refresh token
     *     tags: [Auth]
     *     responses:
     *       204:
     *         description: Logged out and cookie cleared (also succeeds if already logged out)
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    logout = async (req: Request, res: Response): Promise<void> => {
        const token = req.cookies?.[REFRESH_COOKIE];
        if (token) await authService.logout(token);

        // Sets a Set-Cookie header with a date in the past, so the browser deletes the cookie
        res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
        res.sendStatus(204);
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
