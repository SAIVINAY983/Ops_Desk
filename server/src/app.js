import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import incidentRoutes from './routes/incident.routes.js';
import workflowRoutes from './routes/workflow.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import assetRoutes from './routes/asset.routes.js';
import feedbackRoutes from './routes/feedback.routes.js';
import { verifyCsrfProtection } from './middleware/csrf.middleware.js';
import { apiRateLimiter } from './middleware/rateLimit.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { AppError } from './utils/AppError.js';

const app = express();
app.disable('x-powered-by');

if (env.trustProxy > 0) {
  app.set('trust proxy', env.trustProxy);
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser / same-origin requests without an Origin header.
      if (!origin) return callback(null, true);

      const normalized = origin.trim().replace(/\/+$/, '');
      if (env.allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      return callback(new AppError('Origin not allowed by CORS policy.', 403));
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());
app.use('/api', apiRateLimiter);
app.use('/api', verifyCsrfProtection);

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/feedback', feedbackRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
