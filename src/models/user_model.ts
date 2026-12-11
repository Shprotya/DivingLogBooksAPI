import { Schema, model } from 'mongoose';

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
