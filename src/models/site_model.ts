import { Schema, model } from 'mongoose';

// Allowed values, shared by Zod (src/validation) and Mongoose (below)
export const SITE_TYPES = ['reef', 'wreck', 'wall', 'shore', 'cave'] as const;
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;

// TypeScript types built from the arrays above, e.g. 'reef' | 'wreck' | ...
export type SiteType = (typeof SITE_TYPES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];

/**
 * @openapi
 * components:
 *   schemas:
 *     Site:
 *       allOf:
 *         - $ref: '#/components/schemas/CreateSiteInput'
 *         - type: object
 *           properties:
 *             _id:
 *               type: string
 *               example: 6650f1c2a1b2c3d4e5f60718
 *             createdAt:
 *               type: string
 *               format: date-time
 *             updatedAt:
 *               type: string
 *               format: date-time
 */

export interface ISite {
    name: string;
    country: string;
    maxDepth: number;
    siteType: SiteType;
    difficulty: Difficulty;
}

// Mongoose schema: how a site is stored in MongoDB
const siteSchema = new Schema<ISite>(
    {
        name: { type: String, required: true, trim: true },
        country: { type: String, required: true, trim: true },
        maxDepth: { type: Number, required: true, min: 1, max: 130 },
        siteType: { type: String, required: true, enum: [...SITE_TYPES] },
        difficulty: { type: String, required: true, enum: [...DIFFICULTIES] },
    },
    { timestamps: true }
);

// The same site name can't appear twice in the same country
siteSchema.index({ name: 1, country: 1 }, { unique: true });

export const SiteModel = model<ISite>('DiveSite', siteSchema);