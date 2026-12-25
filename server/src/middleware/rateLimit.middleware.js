import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const createRateLimiter = ({ max, message, skip }) =>
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

export const apiRateLimiter = createRateLimiter({
  max: env.apiRateLimitMax,
  message: 'Too many requests. Please slow down and try again shortly.',
  skip: (req) => req.path.startsWith('/health'),
});

export const loginRateLimiter = createRateLimiter({
  max: env.loginRateLimitMax,
  message: 'Too many login attempts. Please try again later.',
});

export const registerRateLimiter = createRateLimiter({
  max: env.registerRateLimitMax,
  message: 'Too many registration attempts. Please try again later.',
});
