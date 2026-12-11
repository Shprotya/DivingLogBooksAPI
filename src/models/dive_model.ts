import { Schema, model, Types } from 'mongoose';

/**
 * @openapi
 * components:
 *   schemas:
 *     Dive:
 *       allOf:
 *         - $ref: '#/components/schemas/CreateDiveInput'
 *         - type: object
 *           properties:
 *             _id:
 *               type: string
 *               example: 6650f1c2a1b2c3d4e5f60799
 *             owner:
 *               type: string
 *               description: Id of the user who logged the dive. Set by the server from the token.
 *               example: 6650f1c2a1b2c3d4e5f60111
 *             createdAt:
 *               type: string
 *               format: date-time
 *             updatedAt:
 *               type: string
 *               format: date-time
 */

export interface ISighting {
    name: string;
    count: number;
}

export interface IDive {
    owner: Types.ObjectId;
    date: Date;
    site: Types.ObjectId;
    maxDepth: number;
    duration: number;
    waterTemp?: number;
    visibility?: number;
    rating?: number;
    notes?: string;
    sightings: ISighting[];
}

// Sightings are stored inside each dive document, not in their own collection
const sightingSchema = new Schema<ISighting>(
    {
        name: { type: String, required: true, trim: true, lowercase: true },
        count: { type: Number, min: 1, max: 10000, default: 1 },
    },
    { _id: false }
);

// Mongoose schema: how a dive is stored in MongoDB
const diveSchema = new Schema<IDive>(
    {
        // The user who logged this dive. Set from the token, never from the request body.
        owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        date: { type: Date, required: true },
        // Reference to a document in the DiveSite collection
        site: { type: Schema.Types.ObjectId, ref: 'DiveSite', required: true },
        maxDepth: { type: Number, required: true, min: 1, max: 130 },
        duration: { type: Number, required: true, min: 1, max: 300 },
        waterTemp: { type: Number, min: -2, max: 35 },
        visibility: { type: Number, min: 0, max: 60 },
        rating: { type: Number, min: 1, max: 5 },
        notes: { type: String, trim: true, maxlength: 1000 },
        sightings: { type: [sightingSchema], default: [] },
    },
    { timestamps: true }
);

// Speeds up "all dives at this site" and sorting by date
diveSchema.index({ site: 1 });
diveSchema.index({ date: -1 });
// Speeds up "my dives, newest first" (every dive list is filtered by owner)
diveSchema.index({ owner: 1, date: -1 });

export const DiveModel = model<IDive>('Dive', diveSchema);