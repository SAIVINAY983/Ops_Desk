import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const createAuthRateLimiter = ({ max, message }) =>
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

export const loginRateLimiter = createAuthRateLimiter({
  max: env.loginRateLimitMax,
  message: 'Too many login attempts. Please try again later.',
});

export const registerRateLimiter = createAuthRateLimiter({
  max: env.registerRateLimitMax,
  message: 'Too many registration attempts. Please try again later.',
});
