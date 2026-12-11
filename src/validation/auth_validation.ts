import { z } from 'zod';

/**
 * @openapi
 * components:
 *   schemas:
 *     RegisterInput:
 *       type: object
 *       required:
 *         - name
 *         - email
 *         - password
 *       properties:
 *         name:
 *           type: string
 *           maxLength: 100
 *           example: Lisa
 *         email:
 *           type: string
 *           format: email
 *           example: lisa@example.com
 *         password:
 *           type: string
 *           minLength: 8
 *           maxLength: 64
 *           example: a long dive password
 *     LoginInput:
 *       type: object
 *       required:
 *         - email
 *         - password
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           example: lisa@example.com
 *         password:
 *           type: string
 *           example: a long dive password
 */

export const registerSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1).max(100),
        // trim + lowercase before checking, so the stored email is always in one form
        email: z.string().trim().toLowerCase().pipe(z.email()),
        // NIST guidance: length matters more than character rules. The max stops
        // someone sending a huge password to make hashing slow.
        password: z.string().min(8).max(64),
    }),
});

export const loginSchema = z.object({
    body: z.object({
        email: z.string().trim().toLowerCase().pipe(z.email()),
        // No min length here: a wrong password should get the normal 401,
        // not a hint about the password rules
        password: z.string().min(1).max(64),
    }),
}); 
