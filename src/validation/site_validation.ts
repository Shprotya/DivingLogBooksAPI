import { z } from 'zod';
import { SITE_TYPES, DIFFICULTIES } from '../models/site_model';

// What a valid site looks like in a request body
const siteBody = z.object({
    name: z.string().trim().min(2).max(100),
    country: z.string().trim().min(2).max(60),
    maxDepth: z.number().min(1).max(130),
    siteType: z.enum(SITE_TYPES),
    difficulty: z.enum(DIFFICULTIES),
});

// The validate middleware checks { body, params, query },
// so each schema says which part of the request it describes
export const createSiteSchema = z.object({
    body: siteBody,
});

// PUT replaces the whole site, so it needs the same fields as POST
export const updateSiteSchema = createSiteSchema;
