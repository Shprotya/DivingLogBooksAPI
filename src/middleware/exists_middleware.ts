import { Request, Response, NextFunction } from 'express';
import { Model } from 'mongoose';
import { NotFoundError } from '../utils/apperrors';

// Checks the id in the URL points to a real document before the body is validated,
// so a missing resource gives 404 even when the body is also invalid.
// The id format is already checked by validate(idParamsSchema), which runs first.
export const requireExisting = (model: Model<any>, name: string) =>
    async (req: Request<{ id: string }>, _res: Response, next: NextFunction): Promise<void> => {
        if (!(await model.exists({ _id: req.params.id }))) {
            next(new NotFoundError(name));
            return;
        }
        next();
    };
