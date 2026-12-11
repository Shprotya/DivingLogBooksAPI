import { Request, Response, NextFunction } from 'express';
import { AuthService, TokenPayload } from '../services/auth_service';
import { UnauthorizedError } from '../utils/apperrors';

// Tell TypeScript that a Request can now carry the decoded token
declare global {
    namespace Express {
        interface Request {
            user?: TokenPayload;
        }
    }
}

const authService = new AuthService();

// Protects a route. Expects the header:  Authorization: Bearer <token>
// Valid token   -> puts the payload on req.user and calls next()
// Missing/bad   -> passes an UnauthorizedError on, so the client gets a 401
export const authenticateJWT = (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        next(new UnauthorizedError('Missing or invalid Authorization header'));
        return;
    }

    // "Bearer eyJhbGci..." -> "eyJhbGci..."
    const token = authHeader.split(' ')[1];

    try {
        // Throws if the signature is wrong or the token has expired.
        // No database lookup needed: the signature proves the server issued it.
        req.user = authService.verifyToken(token);
        next();
    } catch {
        next(new UnauthorizedError('Invalid or expired token'));
    }
};
