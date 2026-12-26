import mongoose from 'mongoose';
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  ASSET_TYPES,
} from '../models/Asset.js';
import { MAINTENANCE_TYPES } from '../models/AssetMaintenance.js';
import { AppError } from '../utils/AppError.js';

export const validateObjectId = (id, label = 'ID') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

const parseOptionalDate = (value, label) => {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return d;
};

const validatePurchaseInfo = (raw = {}) => {
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError('purchaseInfo must be an object.', 400);
  }
  const info = {};
  if (raw.purchaseDate !== undefined) {
    info.purchaseDate = parseOptionalDate(raw.purchaseDate, 'purchaseDate');
  }
  if (raw.warrantyExpiryDate !== undefined) {
    info.warrantyExpiryDate = parseOptionalDate(raw.warrantyExpiryDate, 'warrantyExpiryDate');
  }
  if (raw.purchaseCost !== undefined && raw.purchaseCost !== null && raw.purchaseCost !== '') {
    const cost = Number(raw.purchaseCost);
    if (!Number.isFinite(cost) || cost < 0) {
      throw new AppError('purchaseCost must be a non-negative number.', 400);
    }
    info.purchaseCost = cost;
  }
  if (raw.invoiceNumber !== undefined) {
    info.invoiceNumber = String(raw.invoiceNumber).trim().slice(0, 80);
  }
  return info;
};

export const validateCreateAssetInput = (body = {}) => {
  const errors = [];
  const assetTag = typeof body.assetTag === 'string' ? body.assetTag.trim().toUpperCase() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const assetType = typeof body.assetType === 'string' ? body.assetType.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const serialNumber =
    typeof body.serialNumber === 'string' && body.serialNumber.trim()
      ? body.serialNumber.trim()
      : undefined;
  const licenseKey =
    typeof body.licenseKey === 'string' && body.licenseKey.trim()
      ? body.licenseKey.trim()
      : undefined;

  if (!assetTag || assetTag.length < 3 || assetTag.length > 40) {
    errors.push('assetTag must be between 3 and 40 characters.');
  }
  if (!name || name.length < 2 || name.length > 120) {
    errors.push('Asset name must be between 2 and 120 characters.');
  }
  if (!ASSET_TYPES.includes(assetType)) {
    errors.push(`assetType must be one of: ${ASSET_TYPES.join(', ')}.`);
  }
  if (!ASSET_CATEGORIES.includes(category)) {
    errors.push(`category must be one of: ${ASSET_CATEGORIES.join(', ')}.`);
  }

  if (assetType === 'Hardware' && (!serialNumber || serialNumber.length < 3)) {
    errors.push('Hardware assets require a serialNumber (at least 3 characters).');
  }
  if (assetType === 'Software' && (!licenseKey || licenseKey.length < 3)) {
    errors.push('Software assets require a licenseKey / software identifier (at least 3 characters).');
  }

  if (errors.length > 0) {
    throw new AppError(errors[0], 400, errors);
  }

  const purchaseInfo = body.purchaseInfo ? validatePurchaseInfo(body.purchaseInfo) : {};

  return {
    assetTag,
    serialNumber,
    licenseKey,
    name,
    assetType,
    category,
    manufacturer: typeof body.manufacturer === 'string' ? body.manufacturer.trim().slice(0, 80) : '',
    modelName: typeof body.modelName === 'string' ? body.modelName.trim().slice(0, 80) : '',
    vendor: typeof body.vendor === 'string' ? body.vendor.trim().slice(0, 80) : '',
    purchaseInfo,
  };
};

export const validateUpdateAssetInput = (body = {}) => {
  const allowed = [
    'name',
    'category',
    'manufacturer',
    'modelName',
    'vendor',
    'serialNumber',
    'licenseKey',
    'purchaseInfo',
  ];
  const keys = Object.keys(body);
  if (keys.length === 0) {
    throw new AppError('No update fields provided.', 400);
  }
  const forbidden = keys.filter((k) => !allowed.includes(k));
  if (forbidden.length > 0) {
    throw new AppError(`Cannot update field(s) here: ${forbidden.join(', ')}.`, 400);
  }

  const updates = {};
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (name.length < 2 || name.length > 120) {
      throw new AppError('Asset name must be between 2 and 120 characters.', 400);
    }
    updates.name = name;
  }
  if (body.category !== undefined) {
    const category = String(body.category).trim();
    if (!ASSET_CATEGORIES.includes(category)) {
      throw new AppError(`Invalid category: ${category}`, 400);
    }
    updates.category = category;
  }
  for (const field of ['manufacturer', 'modelName', 'vendor']) {
    if (body[field] !== undefined) {
      updates[field] = String(body[field]).trim().slice(0, 80);
    }
  }
  if (body.serialNumber !== undefined) {
    updates.serialNumber = String(body.serialNumber).trim() || undefined;
  }
  if (body.licenseKey !== undefined) {
    updates.licenseKey = String(body.licenseKey).trim() || undefined;
  }
  if (body.purchaseInfo !== undefined) {
    updates.purchaseInfo = validatePurchaseInfo(body.purchaseInfo);
  }

  return updates;
};

export const validateAssignAssetInput = (body = {}) => {
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
  if (body.assignedTo === null || body.assignedTo === '' || body.action === 'return') {
    return { action: 'return', assignedTo: null, notes };
  }
  const assignedTo = validateObjectId(body.assignedTo, 'assignee user ID');
  return { action: body.action === 'transfer' ? 'transfer' : 'assign', assignedTo, notes };
};

export const validateAssetStatusInput = (body = {}) => {
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (!ASSET_STATUSES.includes(status)) {
    throw new AppError(`Status must be one of: ${ASSET_STATUSES.join(', ')}.`, 400);
  }
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
  return { status, notes };
};

export const validateMaintenanceInput = (body = {}) => {
  const maintenanceType =
    typeof body.maintenanceType === 'string' ? body.maintenanceType.trim() : '';
  if (!MAINTENANCE_TYPES.includes(maintenanceType)) {
    throw new AppError(`maintenanceType must be one of: ${MAINTENANCE_TYPES.join(', ')}.`, 400);
  }

  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  if (summary.length < 3 || summary.length > 1000) {
    throw new AppError('Maintenance summary must be between 3 and 1000 characters.', 400);
  }

  let cost = 0;
  if (body.cost !== undefined && body.cost !== null && body.cost !== '') {
    cost = Number(body.cost);
    if (!Number.isFinite(cost) || cost < 0) {
      throw new AppError('Maintenance cost must be a non-negative number.', 400);
    }
  }

  const performedAt = parseOptionalDate(body.performedAt, 'performedAt') || new Date();
  const nextScheduledAt = parseOptionalDate(body.nextScheduledAt, 'nextScheduledAt');
  if (body.moveToMaintenance !== undefined && typeof body.moveToMaintenance !== 'boolean') {
    throw new AppError('moveToMaintenance must be a boolean.', 400);
  }
  const moveToMaintenance = body.moveToMaintenance !== undefined ? body.moveToMaintenance : false;

  return { maintenanceType, summary, cost, performedAt, nextScheduledAt, moveToMaintenance };
};

export const validateDependencyInput = (body = {}) => ({
  dependencyId: validateObjectId(body.dependencyId, 'dependency asset ID'),
});

export const validateAssetListQuery = (query = {}) => {
  const filters = {};
  if (query.assetType) {
    const t = String(query.assetType).trim();
    if (!ASSET_TYPES.includes(t)) throw new AppError(`Invalid assetType: ${t}`, 400);
    filters.assetType = t;
  }
  if (query.category) {
    const c = String(query.category).trim();
    if (!ASSET_CATEGORIES.includes(c)) throw new AppError(`Invalid category: ${c}`, 400);
    filters.category = c;
  }
  if (query.status) {
    const s = String(query.status).trim();
    if (!ASSET_STATUSES.includes(s)) throw new AppError(`Invalid status: ${s}`, 400);
    filters.status = s;
  }
  if (query.assignedTo) {
    filters.assignedTo = validateObjectId(String(query.assignedTo).trim(), 'assignedTo');
  }
  if (query.warrantyExpiring === 'true') {
    filters.warrantyExpiring = true;
  }
  if (query.search) {
    filters.search = String(query.search).trim();
  }

  const page = query.page !== undefined ? Number(query.page) : 1;
  const limit = query.limit !== undefined ? Number(query.limit) : 10;
  if (!Number.isInteger(page) || page < 1) throw new AppError('Page must be a positive integer.', 400);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError('Limit must be between 1 and 100.', 400);
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    tag: { assetTag: 1 },
    warranty: { 'purchaseInfo.warrantyExpiryDate': 1 },
  };
  const sort = sortMap[String(query.sort || 'newest').toLowerCase()] || { createdAt: -1 };

  return { filters, page, limit, sort };
};

export const validateSubPagination = (query = {}) => {
  const page = query.page !== undefined ? Number(query.page) : 1;
  const limit = query.limit !== undefined ? Number(query.limit) : 10;
  if (!Number.isInteger(page) || page < 1) throw new AppError('Page must be a positive integer.', 400);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new AppError('Limit must be between 1 and 50.', 400);
  }
  return { page, limit };
};
