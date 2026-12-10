import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../utils/apperrors';

// Checks the request against a Zod schema shaped like { body, params, query }.
// If it fails, the error goes to the global errorHandler, which sends the 400.
export const validate = (schema: z.ZodType) =>
    async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        // Async because the dive schema still awaits the database (until step 4)
        const validation = await schema.safeParseAsync({
            body: req.body,
            params: req.params,
            query: req.query,
        });

        if (!validation.success) {
            next(new ValidationError('Validation failed', validation.error.issues));
            return;
        }

        // Zod returns cleaned data (trimmed, lowercased, dates converted), so use it
        const data = validation.data as { body?: unknown };
        if (data.body !== undefined) {
            req.body = data.body;
        }

        next();
    };
