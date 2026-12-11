import { Request, Response, NextFunction } from 'express';
import { DiveModel } from '../models/dive_model';
import { ForbiddenError, NotFoundError } from '../utils/apperrors';

// GET, PUT and DELETE /dives/:id - the dive must exist (404) and belong to the logged-in user (403).
// Runs after authenticateJWT (so req.user is set) and validate(idParamsSchema) (so the id is well-formed).
export const requireDiveOwner = async (req: Request<{ id: string }>, _res: Response, next: NextFunction): Promise<void> => {
    // Only the owner field is needed, so select just that
    const dive = await DiveModel.findById(req.params.id).select('owner');

    if (!dive) {
        next(new NotFoundError('Dive'));
        return;
    }

    // owner is an ObjectId and sub is a string: .equals() compares them correctly (=== would not)
    if (!dive.owner.equals(req.user!.sub)) {
        next(new ForbiddenError('You can only access your own dives'));
        return;
    }

    next();
};
