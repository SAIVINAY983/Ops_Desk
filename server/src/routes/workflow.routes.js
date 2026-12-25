import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';
import * as workflowController from '../controllers/workflow.controller.js';

const router = Router();

router.use(authenticateUser, authorizeRoles(USER_ROLES.ADMIN));

router.post('/', workflowController.createRule);
router.get('/', workflowController.listRules);
router.post('/sla-sweep', workflowController.runSlaSweep);
router.get('/:id', workflowController.getRuleById);
router.patch('/:id', workflowController.updateRule);
router.patch('/:id/toggle', workflowController.toggleRule);
router.post('/:id/test', workflowController.dryRunRule);
router.get('/:id/executions', workflowController.listExecutions);

export default router;
