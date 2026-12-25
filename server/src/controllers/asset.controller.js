import * as assetService from '../services/asset.service.js';
import * as assetAnalyticsService from '../services/assetAnalytics.service.js';
import {
  validateAssetListQuery,
  validateAssetStatusInput,
  validateAssignAssetInput,
  validateCreateAssetInput,
  validateDependencyInput,
  validateMaintenanceInput,
  validateObjectId,
  validateSubPagination,
  validateUpdateAssetInput,
} from '../validators/asset.validator.js';

export const createAsset = async (req, res, next) => {
  try {
    const input = validateCreateAssetInput(req.body);
    const asset = await assetService.createAsset(input, req.user);
    res.status(201).json({
      success: true,
      message: 'Asset registered successfully.',
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const listAssets = async (req, res, next) => {
  try {
    const queryOptions = validateAssetListQuery(req.query);
    const result = await assetService.listAssets(queryOptions, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getAnalytics = async (_req, res, next) => {
  try {
    const analytics = await assetAnalyticsService.getAssetAnalytics();
    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
};

export const getAssetById = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const asset = await assetService.getAssetById(id, req.user);
    res.status(200).json({
      success: true,
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAsset = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const updates = validateUpdateAssetInput(req.body);
    const asset = await assetService.updateAsset(id, updates, req.user);
    res.status(200).json({
      success: true,
      message: 'Asset updated successfully.',
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const assignOrTransferAsset = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const input = validateAssignAssetInput(req.body);
    const asset = await assetService.assignOrTransferAsset(id, input, req.user);
    res.status(200).json({
      success: true,
      message: 'Asset assignment updated successfully.',
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAssetStatus = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const input = validateAssetStatusInput(req.body);
    const asset = await assetService.updateAssetStatus(id, input, req.user);
    res.status(200).json({
      success: true,
      message: 'Asset status updated successfully.',
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const logMaintenance = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const input = validateMaintenanceInput(req.body);
    const maintenance = await assetService.logMaintenance(id, input, req.user);
    res.status(201).json({
      success: true,
      message: 'Maintenance record logged successfully.',
      data: { maintenance },
    });
  } catch (error) {
    next(error);
  }
};

export const addDependency = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const { dependencyId } = validateDependencyInput(req.body);
    const asset = await assetService.addDependency(id, dependencyId, req.user);
    res.status(200).json({
      success: true,
      message: 'Dependency added successfully.',
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const removeDependency = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const depId = validateObjectId(req.params.depId, 'dependency ID');
    const asset = await assetService.removeDependency(id, depId, req.user);
    res.status(200).json({
      success: true,
      message: 'Dependency removed successfully.',
      data: { asset },
    });
  } catch (error) {
    next(error);
  }
};

export const getHistory = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const pagination = validateSubPagination(req.query);
    const result = await assetService.getAssetHistory(id, pagination, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getMaintenance = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const pagination = validateSubPagination(req.query);
    const result = await assetService.getAssetMaintenance(id, pagination, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getTickets = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const pagination = validateSubPagination(req.query);
    const result = await assetService.getAssetTickets(id, pagination, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getIncidents = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'asset ID');
    const pagination = validateSubPagination(req.query);
    const result = await assetService.getAssetIncidents(id, pagination, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
