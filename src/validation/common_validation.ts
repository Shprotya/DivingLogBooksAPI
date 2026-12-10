import { z } from 'zod';
import { isValidId } from '../utils/request_helpers';

// A MongoDB id: 24 hex characters. Checked here so a bad id gives a 400
// instead of a Mongoose CastError (which would become a 500).
export const objectId = z.string().refine(isValidId, 'Invalid id');

// For any route with /:id in the URL
export const idParamsSchema = z.object({
    params: z.object({
        id: objectId,
    }),
});
