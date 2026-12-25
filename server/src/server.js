import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { startAutomationScheduler, stopAutomationScheduler } from './jobs/automationScheduler.js';

let httpServer = null;
let isShuttingDown = false;

const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}. Starting graceful shutdown...`);

  try {
    stopAutomationScheduler();

    if (httpServer) {
      await new Promise((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()));
        httpServer.closeIdleConnections?.();
      });
      console.log('HTTP server closed.');
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log('MongoDB connection closed.');
    }

    process.exit(exitCode);
  } catch (error) {
    console.error('Error during graceful shutdown:', error.message);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
  shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  shutdown('uncaughtException', 1);
});

const startServer = async () => {
  try {
    // Validate required secrets and configuration before connecting or listening.
    void env.jwtSecret;
    void env.csrfSecret;

    // Ensure database is connected before accepting any HTTP traffic.
    await connectDB();
    startAutomationScheduler();

    httpServer = app.listen(env.port, () => {
      console.log(`OpsDesk API server running on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    console.error('Server startup aborted:', error.message);
    process.exit(1);
  }
};

startServer();
