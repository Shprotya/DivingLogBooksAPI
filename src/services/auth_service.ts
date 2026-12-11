import argon2 from 'argon2';
import { mongo } from 'mongoose';
import { UserModel } from '../models/user_model';
import { UserAlreadyExistsError } from '../utils/apperrors';

// What the API sends back about a user: never the password hash
export interface PublicUser {
    _id: string;
    name: string;
    email: string;
}

// OWASP minimum settings for Argon2id: 19 MiB memory, 2 iterations, 1 thread.
// Hashing is slow on purpose, so guessing passwords from a stolen hash is slow too.
const hashOptions = {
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
}
