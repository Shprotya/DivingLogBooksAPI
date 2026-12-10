import { Request, Response, NextFunction } from 'express';
import { SiteService } from '../services/site_service';
import { ConflictError } from '../utils/apperrors';

const siteService = new SiteService();

// Checks that need the database, so they can't be done by Zod alone.
// They run after validate(), so the id and body are already known to be well formed.

// PUT /sites/:id - a site can't become shallower than a dive already logged there
export const checkSiteDepth = async (req: Request<{ id: string }>, _res: Response, next: NextFunction): Promise<void> => {
    const deepest = await siteService.getDeepestDive(req.params.id);

    if (deepest && req.body.maxDepth < deepest.maxDepth) {
        next(new ConflictError(
            `A dive at this site went to ${deepest.maxDepth} m, so its maximum depth can't be lower than that`
        ));
        return;
    }
    next();
};

// DELETE /sites/:id - a site with dives can't be deleted, or those dives would point at nothing
export const blockIfSiteHasDives = async (req: Request<{ id: string }>, _res: Response, next: NextFunction): Promise<void> => {
    if (await siteService.hasDives(req.params.id)) {
        next(new ConflictError('This site has dives logged at it. Delete those dives first.'));
        return;
    }
    next();
};
