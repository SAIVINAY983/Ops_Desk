import { Router } from 'express';
import { getCsrfToken, getMe, login, logout, register } from '../controllers/auth.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { loginRateLimiter, registerRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

router.get('/csrf-token', getCsrfToken);
router.post('/register', registerRateLimiter, register);
router.post('/login', loginRateLimiter, login);
router.post('/logout', logout);
router.get('/me', authenticateUser, getMe);

export default router;
