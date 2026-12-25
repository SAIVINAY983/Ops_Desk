import mongoose from 'mongoose';

const workflowExecutionSchema = new mongoose.Schema(
  {
    rule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkflowRule',
      required: true,
    },
    trigger: {
      type: String,
      required: true,
    },
    targetType: {
      type: String,
      required: true,
      enum: ['Ticket', 'Incident'],
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['pending', 'succeeded', 'failed', 'skipped'],
      default: 'pending',
    },
    attempts: {
      type: Number,
      default: 1,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: '',
    },
    actionsExecuted: [
      {
        type: { type: String },
        status: { type: String },
        detail: { type: String },
      },
    ],
    executedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

workflowExecutionSchema.index({ rule: 1, targetId: 1, status: 1 });
workflowExecutionSchema.index({ status: 1, nextRetryAt: 1 });
workflowExecutionSchema.index({ createdAt: -1 });

const WorkflowExecution = mongoose.model('WorkflowExecution', workflowExecutionSchema);

export default WorkflowExecution;
