import { env } from '../config/env.js';

export const getHealthStatus = (req, res) => {
  res.status(200).json({
    success: true,
    service: 'OpsDesk API',
    status: 'ok',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
};
