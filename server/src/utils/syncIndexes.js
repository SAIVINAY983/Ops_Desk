import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Ticket from '../models/Ticket.js';
import Comment from '../models/Comment.js';
import TicketActivity from '../models/TicketActivity.js';
import Incident from '../models/Incident.js';
import IncidentActivity from '../models/IncidentActivity.js';
import WorkflowRule from '../models/WorkflowRule.js';
import WorkflowExecution from '../models/WorkflowExecution.js';
import Notification from '../models/Notification.js';
import Asset from '../models/Asset.js';
import AssetHistory from '../models/AssetHistory.js';
import AssetMaintenance from '../models/AssetMaintenance.js';
import Feedback from '../models/Feedback.js';

const syncAllIndexes = async () => {
  await connectDB();
  await Promise.all([
    User.syncIndexes(),
    Ticket.syncIndexes(),
    Comment.syncIndexes(),
    TicketActivity.syncIndexes(),
    Incident.syncIndexes(),
    IncidentActivity.syncIndexes(),
    WorkflowRule.syncIndexes(),
    WorkflowExecution.syncIndexes(),
    Notification.syncIndexes(),
    Asset.syncIndexes(),
    AssetHistory.syncIndexes(),
    AssetMaintenance.syncIndexes(),
    Feedback.syncIndexes(),
  ]);
  console.log('All Mongoose indexes synchronized successfully.');
};

syncAllIndexes()
  .catch((err) => {
    console.error('Index synchronization failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
