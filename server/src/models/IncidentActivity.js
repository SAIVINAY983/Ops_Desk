import mongoose from 'mongoose';

export const INCIDENT_ACTIVITY_ACTIONS = Object.freeze([
  'INCIDENT_CREATED',
  'INCIDENT_UPDATED',
  'PRIORITY_RECALCULATED',
  'STATUS_CHANGED',
  'MAJOR_INCIDENT_DECLARED',
  'COMMANDER_ASSIGNED',
  'OWNER_ASSIGNED',
  'TICKET_LINKED',
  'TICKET_UNLINKED',
  'RCA_UPDATED',
]);

const incidentActivitySchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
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
      enum: INCIDENT_ACTIVITY_ACTIONS,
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

incidentActivitySchema.index({ incident: 1, createdAt: 1 });

const IncidentActivity = mongoose.model('IncidentActivity', incidentActivitySchema);

export default IncidentActivity;
