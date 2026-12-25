import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';
import * as assetController from '../controllers/asset.controller.js';

const router = Router();

router.use(authenticateUser);

router.post('/', authorizeRoles(USER_ROLES.ADMIN), assetController.createAsset);
router.get('/', assetController.listAssets);
router.get(
  '/analytics',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  assetController.getAnalytics
);
router.get('/:id', assetController.getAssetById);
router.patch('/:id', authorizeRoles(USER_ROLES.ADMIN), assetController.updateAsset);
router.patch(
  '/:id/assign',
  authorizeRoles(USER_ROLES.ADMIN),
  assetController.assignOrTransferAsset
);
router.patch(
  '/:id/status',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  assetController.updateAssetStatus
);
router.post(
  '/:id/maintenance',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  assetController.logMaintenance
);
router.post(
  '/:id/dependencies',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  assetController.addDependency
);
router.delete(
  '/:id/dependencies/:depId',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  assetController.removeDependency
);

router.get('/:id/history', assetController.getHistory);
router.get('/:id/maintenance', assetController.getMaintenance);
router.get('/:id/tickets', assetController.getTickets);
router.get('/:id/incidents', assetController.getIncidents);

export default router;
