import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';
import * as ticketController from '../controllers/ticket.controller.js';

const router = Router();

router.use(authenticateUser);

router.post('/', authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.ADMIN), ticketController.createTicket);
router.get('/', ticketController.listTickets);
router.get('/:id', ticketController.getTicketById);
router.patch('/:id', authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.ADMIN), ticketController.updateTicket);
router.patch('/:id/assign', authorizeRoles(USER_ROLES.ADMIN), ticketController.assignTicket);
router.patch('/:id/status', authorizeRoles(USER_ROLES.ENGINEER, USER_ROLES.ADMIN), ticketController.updateTicketStatus);
router.post('/:id/comments', ticketController.addComment);
router.get('/:id/comments', ticketController.getComments);
router.get('/:id/activity', ticketController.getActivityHistory);

export default router;
