import { Schema, model, Types } from 'mongoose';

export interface IRefreshToken {
    tokenHash: string;
    userId: Types.ObjectId;
    expiresAt: Date;
}

// One document per logged-in browser or device.
// Only a HASH of the token is stored, so a leaked database can't be used to log in.
const refreshTokenSchema = new Schema<IRefreshToken>(
    {
        // unique: also makes lookups by hash fast
        tokenHash: { type: String, required: true, unique: true },
        // Which user this login belongs to. index: fast "all tokens of this user"
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        // TTL index: MongoDB deletes the document automatically once this date has passed
        expiresAt: { type: Date, required: true, expires: 0 },
    },
    { timestamps: true }
);

export const RefreshTokenModel = model<IRefreshToken>('RefreshToken', refreshTokenSchema);
