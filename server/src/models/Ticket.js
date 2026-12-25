import mongoose from 'mongoose';

export const TICKET_CATEGORIES = Object.freeze([
  'Hardware',
  'Software',
  'Network',
  'Access',
  'Other',
]);

export const TICKET_PRIORITIES = Object.freeze([
  'Low',
  'Medium',
  'High',
  'Critical',
]);

export const TICKET_STATUSES = Object.freeze([
  'Open',
  'Assigned',
  'In Progress',
  'Resolved',
  'Closed',
]);

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Ticket title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Ticket description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: TICKET_CATEGORIES,
        message: 'Category must be Hardware, Software, Network, Access, or Other',
      },
    },
    priority: {
      type: String,
      enum: {
        values: TICKET_PRIORITIES,
        message: 'Priority must be Low, Medium, High, or Critical',
      },
      default: 'Medium',
    },
    status: {
      type: String,
      enum: {
        values: TICKET_STATUSES,
        message: 'Status must be Open, Assigned, In Progress, Resolved, or Closed',
      },
      default: 'Open',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution notes cannot exceed 2000 characters'],
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    slaDeadline: {
      type: Date,
      required: true,
    },
    slaBreached: {
      type: Boolean,
      default: false,
    },
    slaBreachedNotifiedAt: {
      type: Date,
      default: null,
    },
    slaApproachingNotifiedAt: {
      type: Date,
      default: null,
    },
    linkedIncident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
    },
    relatedAsset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });
ticketSchema.index({ slaDeadline: 1, status: 1 });
ticketSchema.index({ status: 1, slaDeadline: 1, slaBreachedNotifiedAt: 1 });
ticketSchema.index({ status: 1, slaDeadline: 1, slaApproachingNotifiedAt: 1 });
ticketSchema.index({ linkedIncident: 1 });
ticketSchema.index({ relatedAsset: 1, createdAt: -1 });
ticketSchema.index({ createdAt: -1 });

export const generateNextTicketNumber = async () => {
  const counter = await Counter.findByIdAndUpdate(
    'ticketNumber',
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return `OPS-${String(counter.seq).padStart(4, '0')}`;
};

const Ticket = mongoose.model('Ticket', ticketSchema);

export default Ticket;
