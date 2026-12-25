import mongoose from 'mongoose';

export const ACTIVITY_ACTIONS = Object.freeze([
  'TICKET_CREATED',
  'TICKET_UPDATED',
  'TICKET_ASSIGNED',
  'PRIORITY_CHANGED',
  'STATUS_CHANGED',
  'COMMENT_ADDED',
]);

const ticketActivitySchema = new mongoose.Schema(
  {
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: ACTIVITY_ACTIONS,
    },
    previousValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    newValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ticketActivitySchema.index({ ticket: 1, createdAt: 1 });

const TicketActivity = mongoose.model('TicketActivity', ticketActivitySchema);

export default TicketActivity;
