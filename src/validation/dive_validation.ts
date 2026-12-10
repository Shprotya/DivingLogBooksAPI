import { z } from 'zod';
import { objectId } from './common_validation';

/**
 * @openapi
 * components:
 *   schemas:
 *     Sighting:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         name:
 *           type: string
 *           minLength: 1
 *           maxLength: 60
 *           description: Name of the animal seen, stored in lowercase
 *           example: octopus
 *         count:
 *           type: integer
 *           minimum: 1
 *           maximum: 10000
 *           default: 1
 *           example: 2
 *     CreateDiveInput:
 *       type: object
 *       required:
 *         - date
 *         - site
 *         - maxDepth
 *         - duration
 *       properties:
 *         date:
 *           type: string
 *           format: date-time
 *           description: Cannot be in the future
 *           example: 2026-05-03T10:30:00Z
 *         site:
 *           type: string
 *           description: Id of the dive site
 *           example: 6650f1c2a1b2c3d4e5f60718
 *         maxDepth:
 *           type: number
 *           minimum: 1
 *           maximum: 130
 *           description: Deepest point of the dive in metres. Cannot exceed the site's max depth.
 *           example: 18
 *         duration:
 *           type: integer
 *           minimum: 1
 *           maximum: 300
 *           description: Length of the dive in minutes
 *           example: 45
 *         waterTemp:
 *           type: number
 *           minimum: -2
 *           maximum: 35
 *           description: Water temperature in °C
 *           example: 12
 *         visibility:
 *           type: number
 *           minimum: 0
 *           maximum: 60
 *           description: Visibility in metres
 *           example: 8
 *         rating:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *           example: 4
 *         notes:
 *           type: string
 *           maxLength: 1000
 *           example: Calm water, seals followed us back to shore
 *         sightings:
 *           type: array
 *           maxItems: 50
 *           items:
 *             $ref: '#/components/schemas/Sighting'
 */

// One animal seen on a dive. Names are lowercased so "Octopus" and "octopus" are stored the same way.
const sightingBody = z.object({
    name: z.string().trim().toLowerCase().min(1).max(60),
    count: z.number().int().min(1).max(10000).default(1),
});

// What a valid dive looks like in a request body.
// Checks that need the database (site exists, not too deep) are in checkDiveSite middleware.
const diveBody = z.object({
    // JSON sends dates as text, so coerce turns "2026-05-03" into a real Date
    date: z.coerce
        .date()
        .refine((date) => date <= new Date(), { message: 'Dive date cannot be in the future' }),
    site: objectId,
    maxDepth: z.number().min(1).max(130),
    duration: z.number().int().min(1).max(300),
    waterTemp: z.number().min(-2).max(35).optional(),
    visibility: z.number().min(0).max(60).optional(),
    rating: z.number().int().min(1).max(5).optional(),
    notes: z.string().trim().max(1000).optional(),
    sightings: z.array(sightingBody).max(50).default([]),
});

export const createDiveSchema = z.object({
    body: diveBody,
});

// PUT replaces the whole dive, so it needs the same fields as POST
export const updateDiveSchema = createDiveSchema;

// GET /dives?site=<id> - if a site filter is given, it must be a valid id.
// The other filters are optional and ignored when they don't make sense (see the service).
export const listDivesSchema = z.object({
    query: z.object({
        site: objectId.optional(),
    }),
});

// The shape of a dive body after Zod has validated it (site is still a string id here)
export type DiveInput = z.infer<typeof diveBody>;
