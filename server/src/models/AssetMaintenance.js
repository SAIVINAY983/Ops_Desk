import mongoose from 'mongoose';

export const MAINTENANCE_TYPES = Object.freeze([
  'Preventive',
  'Corrective',
  'Upgrade',
  'Inspection',
]);

const assetMaintenanceSchema = new mongoose.Schema(
  {
    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    maintenanceType: {
      type: String,
      required: true,
      enum: MAINTENANCE_TYPES,
    },
    summary: {
      type: String,
      required: [true, 'Maintenance summary is required'],
      trim: true,
      minlength: [3, 'Summary must be at least 3 characters'],
      maxlength: [1000, 'Summary cannot exceed 1000 characters'],
    },
    cost: {
      type: Number,
      min: 0,
      default: 0,
    },
    performedAt: {
      type: Date,
      default: Date.now,
    },
    nextScheduledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

assetMaintenanceSchema.index({ asset: 1, performedAt: -1 });

const AssetMaintenance = mongoose.model('AssetMaintenance', assetMaintenanceSchema);

export default AssetMaintenance;
