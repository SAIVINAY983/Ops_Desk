import mongoose from 'mongoose';
import { env } from './env.js';

let replicaSetDetected = false;

export const isReplicaSet = () => replicaSetDetected;

export const connectDB = async () => {
  const uri = env.mongodbUri;

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB runtime error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });

  const conn = await mongoose.connect(uri, {
    maxPoolSize: env.dbMaxPoolSize,
    minPoolSize: env.dbMinPoolSize,
    socketTimeoutMS: 45000,
    serverSelectionTimeoutMS: 10000,
    autoIndex: env.nodeEnv !== 'production',
  });

  try {
    const hello = await conn.connection.db.admin().command({ hello: 1 });
    replicaSetDetected = Boolean(hello?.setName);
  } catch {
    replicaSetDetected = false;
  }

  console.log(
    `MongoDB connected: ${conn.connection.host}/${conn.connection.name} (replicaSet: ${replicaSetDetected})`
  );
  if (!replicaSetDetected) {
    console.warn(
      'MongoDB is running in standalone mode: multi-document transactions are disabled. Use a replica set (e.g., MongoDB Atlas) for ACID transactions.'
    );
  }

  return conn;
};

/**
 * Executes work inside a MongoDB transaction when connected to a replica set.
 * Never falls back silently if a transaction fails.
 */
export const runInTransaction = async (work) => {
  if (!replicaSetDetected) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
