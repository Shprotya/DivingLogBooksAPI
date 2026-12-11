import { Router } from 'express';
import { SiteController } from '../controllers/site_controller';
import { DiveController } from '../controllers/dive_controller';
import { validate } from '../middleware/validate_middleware';
import { authenticateJWT } from '../middleware/auth_middleware';
import { requireExisting } from '../middleware/exists_middleware';
import { checkSiteDepth, blockIfSiteHasDives } from '../middleware/site_checks_middleware';
import { createSiteSchema, updateSiteSchema } from '../validation/site_validation';
import { idParamsSchema } from '../validation/common_validation';
import { SiteModel } from '../models/site_model';

const router = Router();
const siteController = new SiteController();
const diveController = new DiveController();

// Every route below needs a logged-in user. router.use runs authenticateJWT first
// for every request to this router, so no valid token -> 401 before anything else.
router.use(authenticateJWT);

// Middleware runs left to right. Each one either calls next() or passes an error on.
router.get('/', siteController.getAllSites);
router.get('/:id', validate(idParamsSchema), siteController.getSiteById);
router.post('/', validate(createSiteSchema), siteController.createSite);
// PUT: id format (400) -> site exists (404) -> body valid (400) -> not shallower than its dives (409)
router.put('/:id', validate(idParamsSchema), requireExisting(SiteModel, 'Site'), validate(updateSiteSchema), checkSiteDepth, siteController.updateSite);
router.delete('/:id', validate(idParamsSchema), blockIfSiteHasDives, siteController.deleteSite);
router.get('/:id/dives', validate(idParamsSchema), diveController.getDivesBySite);

export default router;
