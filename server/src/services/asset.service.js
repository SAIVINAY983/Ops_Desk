import { runInTransaction } from '../config/db.js';
import Asset from '../models/Asset.js';
import AssetHistory from '../models/AssetHistory.js';
import AssetMaintenance from '../models/AssetMaintenance.js';
import Incident from '../models/Incident.js';
import Ticket from '../models/Ticket.js';
import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { domainEvents } from '../utils/domainEvents.js';

const USER_POPULATE = 'name email role';
const DEP_POPULATE = 'assetTag name assetType status';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createWithSession = async (Model, doc, session) => {
  if (session) {
    const [created] = await Model.create([doc], { session });
    return created;
  }
  return Model.create(doc);
};

const recordAssetHistory = async (
  {
    assetId,
    performedBy,
    action,
    previousOwner = null,
    newOwner = null,
    previousStatus = null,
    newStatus = null,
    previousValue = null,
    newValue = null,
    notes = '',
  },
  session = null
) =>
  createWithSession(
    AssetHistory,
    {
      asset: assetId,
      performedBy,
      action,
      previousOwner,
      newOwner,
      previousStatus,
      newStatus,
      previousValue,
      newValue,
      notes,
    },
    session
  );

const assertAssetReadAccess = (asset, user) => {
  if (user.role === USER_ROLES.ADMIN || user.role === USER_ROLES.ENGINEER) return;
  if (
    user.role === USER_ROLES.EMPLOYEE &&
    asset.assignedTo &&
    String(asset.assignedTo._id || asset.assignedTo) === String(user._id)
  ) {
    return;
  }
  throw new AppError('Access denied. You do not have permission to view this asset.', 403);
};

const populateAsset = (query) =>
  query
    .populate('assignedTo', USER_POPULATE)
    .populate('createdBy', USER_POPULATE)
    .populate('dependencies', DEP_POPULATE);

export const createAsset = async (input, adminUser) => {
  const assetId = await runInTransaction(async (session) => {
    const asset = await createWithSession(
      Asset,
      {
        ...input,
        status: 'In Stock',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      },
      session
    );

    await recordAssetHistory(
      {
        assetId: asset._id,
        performedBy: adminUser._id,
        action: 'ASSET_CREATED',
        newStatus: 'In Stock',
        newValue: {
          assetTag: asset.assetTag,
          assetType: asset.assetType,
          category: asset.category,
        },
      },
      session
    );

    return asset._id;
  });

  return populateAsset(Asset.findById(assetId));
};

export const listAssets = async ({ filters, page, limit, sort }, user) => {
  const queryFilter = {};

  if (filters.assetType) queryFilter.assetType = filters.assetType;
  if (filters.category) queryFilter.category = filters.category;
  if (filters.status) queryFilter.status = filters.status;

  if (filters.warrantyExpiring) {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    queryFilter['purchaseInfo.warrantyExpiryDate'] = { $gte: now, $lte: in30Days };
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), 'i');
    queryFilter.$or = [
      { assetTag: regex },
      { name: regex },
      { serialNumber: regex },
      { licenseKey: regex },
    ];
  }

  if (user.role === USER_ROLES.EMPLOYEE) {
    queryFilter.assignedTo = user._id;
  } else if (filters.assignedTo) {
    queryFilter.assignedTo = filters.assignedTo;
  }

  const skip = (page - 1) * limit;

  const [assets, totalRecords] = await Promise.all([
    populateAsset(Asset.find(queryFilter)).sort(sort).skip(skip).limit(limit),
    Asset.countDocuments(queryFilter),
  ]);

  return {
    assets,
    pagination: {
      totalRecords,
      currentPage: page,
      totalPages: Math.ceil(totalRecords / limit) || 1,
      limit,
    },
  };
};

export const getAssetById = async (assetId, user) => {
  const asset = await populateAsset(Asset.findById(assetId));
  if (!asset) {
    throw new AppError('Asset not found.', 404);
  }
  assertAssetReadAccess(asset, user);
  return asset;
};

export const updateAsset = async (assetId, updates, adminUser) => {
  const asset = await Asset.findById(assetId);
  if (!asset) {
    throw new AppError('Asset not found.', 404);
  }

  if (asset.assetType === 'Hardware' && updates.serialNumber === undefined && 'serialNumber' in updates) {
    throw new AppError('Hardware assets must retain a serialNumber.', 400);
  }
  if (asset.assetType === 'Software' && updates.licenseKey === undefined && 'licenseKey' in updates) {
    throw new AppError('Software assets must retain a licenseKey.', 400);
  }

  const previousValue = {};
  const newValue = {};

  for (const [k, v] of Object.entries(updates)) {
    if (k === 'purchaseInfo') {
      previousValue.purchaseInfo = asset.purchaseInfo;
      asset.purchaseInfo = { ...(asset.purchaseInfo?.toObject?.() || asset.purchaseInfo), ...v };
      newValue.purchaseInfo = asset.purchaseInfo;
    } else if (asset[k] !== v) {
      previousValue[k] = asset[k];
      newValue[k] = v;
      asset[k] = v;
    }
  }
  asset.updatedBy = adminUser._id;

  await runInTransaction(async (session) => {
    await asset.save(session ? { session } : undefined);
    if (Object.keys(newValue).length > 0) {
      await recordAssetHistory(
        {
          assetId: asset._id,
          performedBy: adminUser._id,
          action: 'ASSET_UPDATED',
          previousValue,
          newValue,
        },
        session
      );
    }
  });

  return populateAsset(Asset.findById(asset._id));
};

export const assignOrTransferAsset = async (assetId, { assignedTo, notes }, adminUser) => {
  const asset = await Asset.findById(assetId);
  if (!asset) {
    throw new AppError('Asset not found.', 404);
  }

  if (asset.status === 'Retired') {
    throw new AppError('Cannot assign or transfer a Retired asset.', 400);
  }
  if (asset.status === 'In Maintenance') {
    throw new AppError('Cannot assign an asset currently In Maintenance.', 400);
  }

  const previousOwner = asset.assignedTo || null;
  const previousStatus = asset.status;

  if (!assignedTo) {
    if (!previousOwner) {
      throw new AppError('Asset is already unassigned (In Stock).', 400);
    }
    asset.assignedTo = null;
    asset.status = 'In Stock';
    asset.updatedBy = adminUser._id;

    await runInTransaction(async (session) => {
      await asset.save(session ? { session } : undefined);
      await recordAssetHistory(
        {
          assetId: asset._id,
          performedBy: adminUser._id,
          action: 'ASSET_RETURNED',
          previousOwner,
          newOwner: null,
          previousStatus,
          newStatus: 'In Stock',
          notes,
        },
        session
      );
    });

    return populateAsset(Asset.findById(asset._id));
  }

  const targetUser = await User.findById(assignedTo);
  if (!targetUser || !targetUser.isActive) {
    throw new AppError('Target user must be an active user account.', 400);
  }

  if (previousOwner && String(previousOwner) === String(assignedTo)) {
    throw new AppError('Asset is already assigned to this user.', 400);
  }

  const historyAction = previousOwner ? 'ASSET_TRANSFERRED' : 'ASSET_ASSIGNED';
  asset.assignedTo = targetUser._id;
  asset.status = 'Assigned';
  asset.updatedBy = adminUser._id;

  await runInTransaction(async (session) => {
    await asset.save(session ? { session } : undefined);
    await recordAssetHistory(
      {
        assetId: asset._id,
        performedBy: adminUser._id,
        action: historyAction,
        previousOwner,
        newOwner: targetUser._id,
        previousStatus,
        newStatus: 'Assigned',
        notes,
      },
      session
    );
  });

  domainEvents.emit('asset.assigned', {
    assetId: asset._id,
    assetTag: asset.assetTag,
    assignedTo: targetUser._id,
  });

  return populateAsset(Asset.findById(asset._id));
};

export const updateAssetStatus = async (assetId, { status, notes }, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) {
    throw new AppError('Asset not found.', 404);
  }

  if (asset.status === 'Retired') {
    throw new AppError('Retired assets cannot change lifecycle status.', 400);
  }

  const previousStatus = asset.status;
  if (previousStatus === status) {
    return populateAsset(Asset.findById(asset._id));
  }

  // Engineers can only manage maintenance lifecycle; ADMIN handles Retired & general overrides.
  if (user.role === USER_ROLES.ENGINEER) {
    const allowedFromMaintenance = asset.assignedTo ? 'Assigned' : 'In Stock';
    const isValidEngineerMove =
      (status === 'In Maintenance' && ['In Stock', 'Assigned'].includes(previousStatus)) ||
      (previousStatus === 'In Maintenance' && status === allowedFromMaintenance);

    if (!isValidEngineerMove) {
      throw new AppError(
        `Engineers can only move assets between ${allowedFromMaintenance} and In Maintenance.`,
        403
      );
    }
  } else {
    if (status === 'Assigned' && !asset.assignedTo) {
      throw new AppError('Use the assignment endpoint to assign an asset to a user.', 400);
    }
    if (status === 'In Stock' && asset.assignedTo) {
      throw new AppError('Use the return action on /assign to return an assigned asset to stock.', 400);
    }
  }

  const previousOwner = asset.assignedTo || null;
  asset.status = status;
  if (status === 'Retired') {
    asset.assignedTo = null;
  }
  asset.updatedBy = user._id;

  await runInTransaction(async (session) => {
    await asset.save(session ? { session } : undefined);
    await recordAssetHistory(
      {
        assetId: asset._id,
        performedBy: user._id,
        action: 'STATUS_CHANGED',
        previousOwner,
        newOwner: asset.assignedTo || null,
        previousStatus,
        newStatus: status,
        notes,
      },
      session
    );
  });

  return populateAsset(Asset.findById(asset._id));
};

export const logMaintenance = async (assetId, input, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) {
    throw new AppError('Asset not found.', 404);
  }
  if (asset.status === 'Retired') {
    throw new AppError('Cannot log maintenance on a Retired asset.', 400);
  }

  const previousStatus = asset.status;
  const shouldMoveToMaintenance = input.moveToMaintenance && asset.status !== 'In Maintenance';

  const maintenanceId = await runInTransaction(async (session) => {
    const record = await createWithSession(
      AssetMaintenance,
      {
        asset: asset._id,
        performedBy: user._id,
        maintenanceType: input.maintenanceType,
        summary: input.summary,
        cost: input.cost,
        performedAt: input.performedAt,
        nextScheduledAt: input.nextScheduledAt,
      },
      session
    );

    if (shouldMoveToMaintenance) {
      asset.status = 'In Maintenance';
      asset.updatedBy = user._id;
      await asset.save(session ? { session } : undefined);
    }

    await recordAssetHistory(
      {
        assetId: asset._id,
        performedBy: user._id,
        action: 'MAINTENANCE_LOGGED',
        previousStatus,
        newStatus: asset.status,
        newValue: {
          maintenanceId: record._id,
          maintenanceType: input.maintenanceType,
          cost: input.cost,
        },
        notes: input.summary,
      },
      session
    );

    return record._id;
  });

  domainEvents.emit('asset.maintenanceLogged', {
    assetId: asset._id,
    assetTag: asset.assetTag,
    maintenanceId,
  });

  return AssetMaintenance.findById(maintenanceId).populate('performedBy', USER_POPULATE);
};

/**
 * Directed dependency: `asset` depends on `dependencyId` (asset -> dependencyId).
 * Cycle check traverses outgoing `dependencies` from `dependencyId` to ensure `assetId` is unreachable.
 * Uses optimistic version check (`__v`) to reject concurrent circular dependency races.
 */
export const addDependency = async (assetId, dependencyId, user) => {
  if (String(assetId) === String(dependencyId)) {
    throw new AppError('An asset cannot depend on itself.', 400);
  }

  const [asset, targetDep] = await Promise.all([
    Asset.findById(assetId),
    Asset.findById(dependencyId),
  ]);

  if (!asset) throw new AppError('Asset not found.', 404);
  if (!targetDep) throw new AppError('Dependency asset not found.', 404);

  if (asset.dependencies.some((id) => String(id) === String(dependencyId))) {
    throw new AppError('Dependency already exists.', 409);
  }

  // BFS from targetDep to detect if assetId is reachable (would form a cycle)
  const visited = new Set();
  const queue = [String(dependencyId)];

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (currentId === String(assetId)) {
      throw new AppError('Circular dependency detected. Cannot add this dependency.', 400);
    }
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const node = await Asset.findById(currentId).select('dependencies');
    if (node?.dependencies?.length) {
      for (const nextId of node.dependencies) {
        const nextStr = String(nextId);
        if (!visited.has(nextStr)) queue.push(nextStr);
      }
    }
  }

  await runInTransaction(async (session) => {
    const updated = await Asset.findOneAndUpdate(
      { _id: asset._id, __v: asset.__v },
      { $addToSet: { dependencies: targetDep._id }, $inc: { __v: 1 }, $set: { updatedBy: user._id } },
      { returnDocument: 'after', session: session || undefined }
    );

    if (!updated) {
      throw new AppError('Concurrent dependency update detected. Please retry.', 409);
    }

    await recordAssetHistory(
      {
        assetId: asset._id,
        performedBy: user._id,
        action: 'DEPENDENCY_ADDED',
        newValue: { dependencyId: String(targetDep._id), assetTag: targetDep.assetTag },
      },
      session
    );
  });

  return populateAsset(Asset.findById(asset._id));
};

export const removeDependency = async (assetId, dependencyId, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) throw new AppError('Asset not found.', 404);

  const exists = asset.dependencies.some((id) => String(id) === String(dependencyId));
  if (!exists) throw new AppError('Dependency not found on this asset.', 404);

  await runInTransaction(async (session) => {
    await Asset.findByIdAndUpdate(
      asset._id,
      { $pull: { dependencies: dependencyId }, $inc: { __v: 1 }, $set: { updatedBy: user._id } },
      { session: session || undefined }
    );

    await recordAssetHistory(
      {
        assetId: asset._id,
        performedBy: user._id,
        action: 'DEPENDENCY_REMOVED',
        previousValue: { dependencyId: String(dependencyId) },
      },
      session
    );
  });

  return populateAsset(Asset.findById(asset._id));
};

export const getAssetHistory = async (assetId, { page, limit }, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) throw new AppError('Asset not found.', 404);
  assertAssetReadAccess(asset, user);

  const skip = (page - 1) * limit;
  const [history, totalRecords] = await Promise.all([
    AssetHistory.find({ asset: asset._id })
      .populate('performedBy', USER_POPULATE)
      .populate('previousOwner', USER_POPULATE)
      .populate('newOwner', USER_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AssetHistory.countDocuments({ asset: asset._id }),
  ]);

  return {
    history,
    pagination: { totalRecords, currentPage: page, totalPages: Math.ceil(totalRecords / limit) || 1, limit },
  };
};

export const getAssetMaintenance = async (assetId, { page, limit }, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) throw new AppError('Asset not found.', 404);
  assertAssetReadAccess(asset, user);

  const skip = (page - 1) * limit;
  const [maintenanceLogs, totalRecords] = await Promise.all([
    AssetMaintenance.find({ asset: asset._id })
      .populate('performedBy', USER_POPULATE)
      .sort({ performedAt: -1 })
      .skip(skip)
      .limit(limit),
    AssetMaintenance.countDocuments({ asset: asset._id }),
  ]);

  return {
    maintenanceLogs,
    pagination: { totalRecords, currentPage: page, totalPages: Math.ceil(totalRecords / limit) || 1, limit },
  };
};

export const getAssetTickets = async (assetId, { page, limit }, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) throw new AppError('Asset not found.', 404);
  assertAssetReadAccess(asset, user);

  const filter = { relatedAsset: asset._id };
  if (user.role === USER_ROLES.EMPLOYEE) {
    filter.createdBy = user._id;
  }

  const skip = (page - 1) * limit;
  const [tickets, totalRecords] = await Promise.all([
    Ticket.find(filter)
      .select('ticketNumber title status priority category createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Ticket.countDocuments(filter),
  ]);

  return {
    tickets,
    pagination: { totalRecords, currentPage: page, totalPages: Math.ceil(totalRecords / limit) || 1, limit },
  };
};

export const getAssetIncidents = async (assetId, { page, limit }, user) => {
  const asset = await Asset.findById(assetId);
  if (!asset) throw new AppError('Asset not found.', 404);
  assertAssetReadAccess(asset, user);

  const filter = { relatedAsset: asset._id };
  if (user.role === USER_ROLES.EMPLOYEE) {
    filter.isMajorIncident = true;
  }

  const skip = (page - 1) * limit;
  const [incidents, totalRecords] = await Promise.all([
    Incident.find(filter)
      .select('incidentNumber title status priority classification isMajorIncident createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);

  return {
    incidents,
    pagination: { totalRecords, currentPage: page, totalPages: Math.ceil(totalRecords / limit) || 1, limit },
  };
};
