import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';
import * as feedbackController from '../controllers/feedback.controller.js';

const router = Router();

router.use(authenticateUser);

router.post('/', authorizeRoles(USER_ROLES.EMPLOYEE), feedbackController.submitFeedback);
router.get('/my', authorizeRoles(USER_ROLES.EMPLOYEE), feedbackController.getMyFeedback);
router.get(
  '/ticket/:ticketId',
  authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.ADMIN),
  feedbackController.getFeedbackByTicket
);
router.get(
  '/analytics',
  authorizeRoles(USER_ROLES.ADMIN),
  feedbackController.getFeedbackAnalytics
);
router.get('/', authorizeRoles(USER_ROLES.ADMIN), feedbackController.listAllFeedback);
router.get(
  '/:id',
  authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.ADMIN),
  feedbackController.getFeedbackById
);

export default router;
