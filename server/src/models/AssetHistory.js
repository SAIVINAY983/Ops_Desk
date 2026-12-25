import mongoose from 'mongoose';

export const ASSET_HISTORY_ACTIONS = Object.freeze([
  'ASSET_CREATED',
  'ASSET_UPDATED',
  'ASSET_ASSIGNED',
  'ASSET_TRANSFERRED',
  'ASSET_RETURNED',
  'STATUS_CHANGED',
  'MAINTENANCE_LOGGED',
  'DEPENDENCY_ADDED',
  'DEPENDENCY_REMOVED',
]);

const assetHistorySchema = new mongoose.Schema(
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
    action: {
      type: String,
      required: true,
      enum: ASSET_HISTORY_ACTIONS,
    },
    previousOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    newOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      default: null,
    },
    previousValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    newValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

assetHistorySchema.index({ asset: 1, createdAt: 1 });

const AssetHistory = mongoose.model('AssetHistory', assetHistorySchema);

export default AssetHistory;
