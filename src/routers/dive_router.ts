import { Router } from 'express';
import { DiveController } from '../controllers/dive_controller';
import { validate } from '../middleware/validate_middleware';
import { requireExisting } from '../middleware/exists_middleware';
import { createDiveSchema, updateDiveSchema } from '../validation/dive_validation';
import { idParamsSchema } from '../validation/common_validation';
import { DiveModel } from '../models/dive_model';

const router = Router();
const diveController = new DiveController();

router.get('/', diveController.getAllDives);
router.get('/:id', validate(idParamsSchema), diveController.getDiveById);
router.post('/', validate(createDiveSchema), diveController.createDive);
// PUT: id format (400) -> dive exists (404) -> body valid (400)
router.put('/:id', validate(idParamsSchema), requireExisting(DiveModel, 'Dive'), validate(updateDiveSchema), diveController.updateDive);
router.delete('/:id', validate(idParamsSchema), diveController.deleteDive);

export default router;
