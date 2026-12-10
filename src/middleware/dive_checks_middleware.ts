import { Request, Response, NextFunction } from 'express';
import { DiveService } from '../services/dive_service';
import { ValidationError } from '../utils/apperrors';

const diveService = new DiveService();

// POST and PUT /dives - the chosen site must exist, and the dive can't be deeper than it.
// Runs after validate(), so req.body.site is already a well-formed id.

export const checkDiveSite = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const { site: siteId, maxDepth } = req.body;
    const site = await diveService.findSite(siteId);

    if (!site) {
        next(new ValidationError('Validation failed', [
            { path: ['body', 'site'], message: `Site with id ${siteId} does not exist` },
        ]));
        return;
    }

    if (maxDepth > site.maxDepth) {
        next(new ValidationError('Validation failed', [
            {
                path: ['body', 'maxDepth'],
                message: `Dive depth (${maxDepth} m) is deeper than the site's maximum depth (${site.maxDepth} m)`,
            },
        ]));
        return;
    }

    next();
};
