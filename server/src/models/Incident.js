import mongoose from 'mongoose';
import { IMPACT_LEVELS, URGENCY_LEVELS } from '../config/incidentMatrix.js';

export const INCIDENT_CLASSIFICATIONS = Object.freeze([
  'Incident',
  'Service Request',
  'Problem',
]);

export const INCIDENT_STATUSES = Object.freeze([
  'Open',
  'Investigating',
  'Identified',
  'Monitoring',
  'Resolved',
  'Closed',
]);

export const INCIDENT_PRIORITIES = Object.freeze([
  'Low',
  'Medium',
  'High',
  'Critical',
]);

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

const rcaSchema = new mongoose.Schema(
  {
    rootCause: { type: String, trim: true, maxlength: 4000, default: '' },
    correctiveActions: { type: String, trim: true, maxlength: 4000, default: '' },
    preventiveActions: { type: String, trim: true, maxlength: 4000, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    classification: {
      type: String,
      required: [true, 'Classification is required'],
      enum: {
        values: INCIDENT_CLASSIFICATIONS,
        message: 'Classification must be Incident, Service Request, or Problem',
      },
      default: 'Incident',
    },
    impact: {
      type: String,
      required: [true, 'Impact level is required'],
      enum: {
        values: IMPACT_LEVELS,
        message: 'Impact must be High, Medium, or Low',
      },
    },
    urgency: {
      type: String,
      required: [true, 'Urgency level is required'],
      enum: {
        values: URGENCY_LEVELS,
        message: 'Urgency must be High, Medium, or Low',
      },
    },
    priority: {
      type: String,
      required: true,
      enum: INCIDENT_PRIORITIES,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Open',
    },
    isMajorIncident: {
      type: Boolean,
      default: false,
    },
    majorDeclaredAt: {
      type: Date,
      default: null,
    },
    commander: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    linkedTickets: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Ticket',
      },
    ],
    relatedAsset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      default: null,
    },
    rca: {
      type: rcaSchema,
      default: () => ({}),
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
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ status: 1, priority: 1, createdAt: -1 });
incidentSchema.index({ owner: 1, status: 1, createdAt: -1 });
incidentSchema.index({ commander: 1, isMajorIncident: 1 });
incidentSchema.index({ linkedTickets: 1 });
incidentSchema.index({ relatedAsset: 1, createdAt: -1 });
incidentSchema.index({ slaDeadline: 1, status: 1 });
incidentSchema.index({ status: 1, slaDeadline: 1, slaBreachedNotifiedAt: 1 });
incidentSchema.index({ status: 1, slaDeadline: 1, slaApproachingNotifiedAt: 1 });
incidentSchema.index({ createdAt: -1 });

export const generateNextIncidentNumber = async () => {
  const counter = await Counter.findByIdAndUpdate(
    'incidentNumber',
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return `INC-${String(counter.seq).padStart(4, '0')}`;
};

const Incident = mongoose.model('Incident', incidentSchema);

export default Incident;
