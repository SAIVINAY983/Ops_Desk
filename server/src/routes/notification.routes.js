import { Router } from 'express';
import { authenticateUser } from '../middleware/auth.middleware.js';
import * as notificationController from '../controllers/notification.controller.js';

const router = Router();

router.use(authenticateUser);

router.get('/', notificationController.listMyNotifications);
router.patch('/:id/read', notificationController.markAsRead);

export default router;
