import express from 'express';
import beneficiaryController from './beneficiaryController.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/types', beneficiaryController.getBeneficiaryTypes);
router.get('/entity-types', beneficiaryController.getEntityTypes);
router.get('/org-units', beneficiaryController.getOrgUnits);
router.get('/org-units/:type', beneficiaryController.getOrgUnitsByType);
router.get('/search-applicant', beneficiaryController.searchApplicant);
router.get('/search', beneficiaryController.searchBeneficiaries);
router.get('/me', beneficiaryController.getCurrentEmployeeInfo);

router.get('/:id(\\d+)', beneficiaryController.getBeneficiaryProfile);
router.get('/', beneficiaryController.listBeneficiaries);
router.post('/', beneficiaryController.createBeneficiaryProfile);
router.put('/:id(\\d+)', beneficiaryController.updateBeneficiaryProfile);
router.delete('/:id(\\d+)', beneficiaryController.deleteBeneficiaryProfile);

export default router;
