import mongoose from 'mongoose';

export const WORKFLOW_TRIGGERS = Object.freeze([
  'ticket.created',
  'ticket.assigned',
  'ticket.priorityChanged',
  'ticket.statusChanged',
  'ticket.slaBreached',
  'incident.created',
  'incident.majorDeclared',
  'incident.slaBreached',
]);

export const WORKFLOW_ACTION_TYPES = Object.freeze([
  'ASSIGN_ENGINEER',
  'SET_PRIORITY',
  'ESCALATE_TO_INCIDENT',
  'CREATE_NOTIFICATION',
]);

const workflowActionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: WORKFLOW_ACTION_TYPES,
    },
    params: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { _id: false }
);

const workflowRuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Rule name is required'],
      trim: true,
      minlength: [3, 'Rule name must be at least 3 characters'],
      maxlength: [120, 'Rule name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    trigger: {
      type: String,
      required: [true, 'Trigger is required'],
      enum: WORKFLOW_TRIGGERS,
    },
    conditions: {
      category: { type: String, trim: true },
      priority: { type: String, trim: true },
      status: { type: String, trim: true },
      classification: { type: String, trim: true },
      impact: { type: String, trim: true },
      urgency: { type: String, trim: true },
    },
    actions: {
      type: [workflowActionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one workflow action is required.',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    maxExecutionsPerTarget: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },
    executionCount: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

workflowRuleSchema.index({ trigger: 1, isActive: 1 });
workflowRuleSchema.index({ createdAt: -1 });

const WorkflowRule = mongoose.model('WorkflowRule', workflowRuleSchema);

export default WorkflowRule;
