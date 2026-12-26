import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import { seedDemo } from './seedDemo.js';

dotenv.config();

const REQUIRED_CONFIRM_VALUE = 'RESET_OPSDESK_DEMO';
const REQUIRED_DB_NAME = 'opsdesk_demo';

const resetDemo = async () => {
  if (process.env.CONFIRM_DEMO_RESET !== REQUIRED_CONFIRM_VALUE) {
    throw new Error(
      `Refusing to reset demo database: set CONFIRM_DEMO_RESET=${REQUIRED_CONFIRM_VALUE} to proceed.`
    );
  }

  if (process.env.DEMO_MONGODB_URI && process.env.DEMO_MONGODB_URI.trim()) {
    process.env.MONGODB_URI = process.env.DEMO_MONGODB_URI.trim();
  }

  await connectDB();

  if (mongoose.connection.name !== REQUIRED_DB_NAME) {
    throw new Error(
      `Safety abort: connected database "${mongoose.connection.name}" is not "${REQUIRED_DB_NAME}". Production database will not be touched.`
    );
  }

  const collections = [
    'feedbacks',
    'comments',
    'ticketactivities',
    'tickets',
    'incidentactivities',
    'incidents',
    'assethistories',
    'assetmaintenances',
    'assets',
    'workflowexecutions',
    'workflowrules',
    'notifications',
    'users',
  ];

  const deletedCounts = {};
  for (const name of collections) {
    const res = await mongoose.connection.db.collection(name).deleteMany({});
    deletedCounts[name] = res.deletedCount;
  }

  console.log('Demo database cleared:', JSON.stringify(deletedCounts));
  await seedDemo({ skipConnect: true });
};

resetDemo()
  .catch((error) => {
    console.error('Demo reset aborted:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
