import mongoose from 'mongoose';
import { env } from '../config/env.js';

export const getHealthStatus = (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'OpsDesk API',
    status: 'ok',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
};

export const getReadinessStatus = (_req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  if (!isDbConnected) {
    return res.status(503).json({
      success: false,
      service: 'OpsDesk API',
      status: 'not_ready',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    success: true,
    service: 'OpsDesk API',
    status: 'ready',
    database: 'connected',
    timestamp: new Date().toISOString(),
  });
};
