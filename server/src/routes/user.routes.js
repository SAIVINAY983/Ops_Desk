import { Router } from 'express';
import { USER_ROLES } from '../models/User.js';
import { listUsers, updateUser } from '../controllers/user.controller.js';
import { authenticateUser, authorizeRoles } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateUser, authorizeRoles(USER_ROLES.ADMIN));

router.get('/', listUsers);
router.patch('/:id', updateUser);

export default router;
