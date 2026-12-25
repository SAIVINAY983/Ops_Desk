import mongoose from 'mongoose';

export const ASSET_TYPES = Object.freeze(['Hardware', 'Software']);

export const ASSET_CATEGORIES = Object.freeze([
  'Laptop',
  'Desktop',
  'Server',
  'Network',
  'Software License',
  'Peripheral',
  'Other',
]);

export const ASSET_STATUSES = Object.freeze([
  'In Stock',
  'Assigned',
  'In Maintenance',
  'Retired',
]);

const purchaseInfoSchema = new mongoose.Schema(
  {
    purchaseDate: { type: Date, default: null },
    purchaseCost: { type: Number, min: 0, default: null },
    invoiceNumber: { type: String, trim: true, maxlength: 80, default: '' },
    warrantyExpiryDate: { type: Date, default: null },
  },
  { _id: false }
);

const assetSchema = new mongoose.Schema(
  {
    assetTag: {
      type: String,
      required: [true, 'Asset tag is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [3, 'Asset tag must be at least 3 characters'],
      maxlength: [40, 'Asset tag cannot exceed 40 characters'],
    },
    serialNumber: {
      type: String,
      trim: true,
      maxlength: [80, 'Serial number cannot exceed 80 characters'],
      default: undefined,
    },
    licenseKey: {
      type: String,
      trim: true,
      maxlength: [120, 'License identifier cannot exceed 120 characters'],
      default: undefined,
    },
    name: {
      type: String,
      required: [true, 'Asset name is required'],
      trim: true,
      minlength: [2, 'Asset name must be at least 2 characters'],
      maxlength: [120, 'Asset name cannot exceed 120 characters'],
    },
    assetType: {
      type: String,
      required: [true, 'Asset type is required'],
      enum: ASSET_TYPES,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ASSET_CATEGORIES,
    },
    manufacturer: { type: String, trim: true, maxlength: 80, default: '' },
    modelName: { type: String, trim: true, maxlength: 80, default: '' },
    vendor: { type: String, trim: true, maxlength: 80, default: '' },
    status: {
      type: String,
      enum: ASSET_STATUSES,
      default: 'In Stock',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    purchaseInfo: {
      type: purchaseInfoSchema,
      default: () => ({}),
    },
    dependencies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Asset',
      },
    ],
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

assetSchema.index({ serialNumber: 1 }, { unique: true, sparse: true });
assetSchema.index({ licenseKey: 1 }, { unique: true, sparse: true });
assetSchema.index({ assignedTo: 1, status: 1 });
assetSchema.index({ assetType: 1, status: 1 });
assetSchema.index({ category: 1, status: 1 });
assetSchema.index({ 'purchaseInfo.warrantyExpiryDate': 1 });
assetSchema.index({ createdAt: -1 });

const Asset = mongoose.model('Asset', assetSchema);

export default Asset;
