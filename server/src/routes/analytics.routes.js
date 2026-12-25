import { Router } from 'express';
import { getDashboard } from '../controllers/analytics.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/dashboard', authenticateUser, getDashboard);

export default router;
