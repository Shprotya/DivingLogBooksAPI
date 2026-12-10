import { z } from 'zod';
import { objectId } from './common_validation';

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
