import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
    PORT: z.coerce.number().int().positive(),
    NODE_ENV: z.enum(["development", "test", "production"]),
    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
    // Signs the access tokens. Long and random, so it can't be guessed.
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    // Access token lifetime in jsonwebtoken format, e.g. "2m", "15m", "1h".
    // The default is only used if the variable is missing from .env.
    JWT_EXPIRES_IN: z.string().default("2m"),
    // Refresh token (and its cookie) lifetime in days
    REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    console.error("Environment validation failed");
    console.error(z.prettifyError(result.error));
    process.exit(1);
}

export const env = {
    port: result.data.PORT,
    nodeEnv: result.data.NODE_ENV,
    mongoURI: result.data.MONGODB_URI,
    jwtSecret: result.data.JWT_SECRET,
    jwtExpiresIn: result.data.JWT_EXPIRES_IN,
    refreshTokenMs: result.data.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
};

export const API_PREFIX = '/api/v1/logbook';
// Front-end addresses allowed to call this API from a browser
export const CLIENT_ORIGINS = ['http://localhost:4200'];
