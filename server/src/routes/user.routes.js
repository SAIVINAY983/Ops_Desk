import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { listUsers } from '../controllers/user.controller.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', authenticateUser, authorizeRoles(USER_ROLES.ADMIN), listUsers);

export default router;
