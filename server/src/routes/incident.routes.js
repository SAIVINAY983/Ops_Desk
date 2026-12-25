import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';
import * as incidentController from '../controllers/incident.controller.js';

const router = Router();

router.use(authenticateUser);

router.post(
  '/',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  incidentController.createIncident
);
router.get('/', incidentController.listIncidents);
router.get('/:id', incidentController.getIncidentById);
router.patch(
  '/:id',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  incidentController.updateIncident
);
router.patch(
  '/:id/major',
  authorizeRoles(USER_ROLES.ADMIN),
  incidentController.setMajorIncident
);
router.patch(
  '/:id/assign',
  authorizeRoles(USER_ROLES.ADMIN),
  incidentController.assignIncident
);
router.patch(
  '/:id/status',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  incidentController.updateIncidentStatus
);
router.post(
  '/:id/tickets',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  incidentController.linkTickets
);
router.delete(
  '/:id/tickets/:ticketId',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  incidentController.unlinkTicket
);
router.patch(
  '/:id/rca',
  authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN),
  incidentController.updateRca
);
router.get('/:id/activity', incidentController.getIncidentActivity);

export default router;
