import { Schema, model } from 'mongoose';

/**
 * @openapi
 * components:
 *   schemas:
 *     PublicUser:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 6650f1c2a1b2c3d4e5f60a01
 *         name:
 *           type: string
 *           example: Lisa
 *         email:
 *           type: string
 *           example: lisa@example.com
 *     TokenResponse:
 *       type: object
 *       properties:
 *         token:
 *           type: string
 *           description: Access token (JWT). Expires after JWT_EXPIRES_IN.
 *           example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 */

export interface IUser {
    name: string;
    email: string;
    passwordHash: string;
}

// Mongoose schema: how a user is stored in MongoDB.
// The real password is never stored, only its Argon2id hash.
const userSchema = new Schema<IUser>(
    {
        name: { type: String, required: true, trim: true },
        // unique: MongoDB itself refuses a second user with the same email (error 11000).
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        // select: false - find(), findOne() and findById() leave the hash out
        // unless a query asks for it with .select('+passwordHash') (only login does)
        passwordHash: { type: String, required: true, select: false },
    },
    { timestamps: true }
);

export const UserModel = model<IUser>('User', userSchema);
