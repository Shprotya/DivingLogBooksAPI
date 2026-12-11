import { Router } from 'express';
import { DiveController } from '../controllers/dive_controller';
import { validate } from '../middleware/validate_middleware';
import { authenticateJWT } from '../middleware/auth_middleware';
import { requireExisting } from '../middleware/exists_middleware';
import { checkDiveSite } from '../middleware/dive_checks_middleware';
import { createDiveSchema, updateDiveSchema, listDivesSchema } from '../validation/dive_validation';
import { idParamsSchema } from '../validation/common_validation';
import { DiveModel } from '../models/dive_model';

const router = Router();
const diveController = new DiveController();

// Every route below needs a logged-in user. router.use runs authenticateJWT first
// for every request to this router, so no valid token -> 401 before anything else.
router.use(authenticateJWT);

router.get('/', validate(listDivesSchema), diveController.getAllDives);
router.get('/:id', validate(idParamsSchema), diveController.getDiveById);
router.post('/', validate(createDiveSchema), checkDiveSite, diveController.createDive);
// PUT: id format (400) -> dive exists (404) -> body valid (400) -> site exists and is deep enough (400)
router.put('/:id', validate(idParamsSchema), requireExisting(DiveModel, 'Dive'), validate(updateDiveSchema), checkDiveSite, diveController.updateDive);
router.delete('/:id', validate(idParamsSchema), diveController.deleteDive);

export default router;
