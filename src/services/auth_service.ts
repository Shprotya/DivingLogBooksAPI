import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { mongo, Types } from 'mongoose';
import { env } from '../config/env';
import { UserModel } from '../models/user_model';
import { RefreshTokenModel } from '../models/refresh_token_model';
import { UnauthorizedError, UserAlreadyExistsError } from '../utils/apperrors';

// What we put inside the access token. Anyone can READ a JWT payload
// (it is only signed, not encrypted), so never put anything secret in here.
export interface TokenPayload {
    sub: string;   // "subject": the user's _id
    email: string;
    name: string;
}

// What login (and later refresh) hand back to the controller
export interface AuthTokens {
    accessToken: string;  // short-lived JWT, sent in the JSON body
    refreshToken: string; // long-lived random string, sent as an httpOnly cookie
}

// What the API sends back about a user: never the password hash
export interface PublicUser {
    _id: string;
    name: string;
    email: string;
}

// OWASP minimum settings for Argon2id: 19 MiB memory, 2 iterations, 1 thread.
// Hashing is slow on purpose, so guessing passwords from a stolen hash is slow too.
// Exported so the seed script hashes passwords exactly the same way
export const hashOptions = {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
} as const;

export class AuthService {
    async register(name: string, email: string, password: string): Promise<PublicUser> {
        // argon2 adds a random salt, so two users with the same password get different hashes
        const passwordHash = await argon2.hash(password, hashOptions);

        try {
            const user = await UserModel.create({ name, email, passwordHash });
            // Build the response by hand so the hash never leaves the server
            return { _id: user._id.toString(), name: user.name, email: user.email };
        } catch (error) {
            // 11000 = duplicate key: the unique index on email
            if (error instanceof mongo.MongoServerError && error.code === 11000) {
                throw new UserAlreadyExistsError();
            }
            throw error;
        }
    }

    async login(email: string, password: string): Promise<AuthTokens> {
        // passwordHash has select: false in the model
        const user = await UserModel.findOne({ email }).select('+passwordHash');

        // Same message for "no such user" and "wrong password", so an attacker
        // can't use login to find out which emails are registered (OWASP)
        if (!user) throw new UnauthorizedError('Invalid email or password');

        const valid = await argon2.verify(user.passwordHash, password);
        if (!valid) throw new UnauthorizedError('Invalid email or password');

        // If hashOptions have been made stronger since this user registered,
        // re-hash now, while we have their plain-text password
        if (argon2.needsRehash(user.passwordHash, hashOptions)) {
            user.passwordHash = await argon2.hash(password, hashOptions);
            await user.save();
        }

        return this.issueTokens(user);
    }

    // Creates a new access token + refresh token pair, and saves the refresh token (hashed).
    private async issueTokens(user: { _id: Types.ObjectId; email: string; name: string }): Promise<AuthTokens> {
        // 32 random bytes: far too many possibilities to guess. base64url = safe in a cookie.
        const refreshToken = crypto.randomBytes(32).toString('base64url');

        await RefreshTokenModel.create({
            tokenHash: this.hashRefreshToken(refreshToken),
            userId: user._id,
            expiresAt: new Date(Date.now() + env.refreshTokenMs),
        });

        const accessToken = this.createToken({ sub: user._id.toString(), email: user.email, name: user.name });

        return { accessToken, refreshToken };
    }

    // SHA-256 (not Argon2) is fine here: the token is long and random, so there's nothing
    // to brute-force, and a fast hash that always gives the same result lets us look it up.
    private hashRefreshToken(token: string): string {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    // Swaps a refresh token for a NEW access token AND a NEW refresh token.
    // The old one is deleted, so each refresh token works only once (rotation).
    async refresh(refreshToken: string): Promise<AuthTokens> {
        // Find AND delete in one step, so two requests can't both use the same token
        const stored = await RefreshTokenModel.findOneAndDelete({
            tokenHash: this.hashRefreshToken(refreshToken),
        });

        // The TTL index removes expired tokens, but only about once a minute,
        // so check the date ourselves as well
        if (!stored || stored.expiresAt < new Date()) {
            throw new UnauthorizedError('Invalid or expired refresh token');
        }

        const user = await UserModel.findById(stored.userId);
        if (!user) throw new UnauthorizedError('User not found');

        return this.issueTokens(user);
    }

    // Deleting the stored token means it can never be used again,
    // even if someone copied the cookie
    async logout(refreshToken: string): Promise<void> {
        await RefreshTokenModel.deleteOne({ tokenHash: this.hashRefreshToken(refreshToken) });
    }

    // Used by GET /auth/me. The token says who the user is; this gets their current details.
    async getUserById(id: string): Promise<PublicUser> {
        const user = await UserModel.findById(id);
        // UnauthorizedError, not NotFoundError: the token is genuine, but its user
        // has been deleted, so the token should no longer be accepted
        if (!user) throw new UnauthorizedError('User not found');
        return { _id: user._id.toString(), name: user.name, email: user.email };
    }

    // Signs the payload with JWT_SECRET. The token stops working after JWT_EXPIRES_IN.
    createToken(payload: TokenPayload): string {
        return jwt.sign(payload, env.jwtSecret, {
            algorithm: 'HS256',
            expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
        });
    }

    // Used by the authenticateJWT middleware (next step).
    // Throws if the signature is wrong or the token has expired.
    verifyToken(token: string): TokenPayload {
        // Pin the algorithm, so a token can't choose its own (e.g. "none")
        return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as TokenPayload;
    }
}
