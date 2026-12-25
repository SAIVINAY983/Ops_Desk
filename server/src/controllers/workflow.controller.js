import * as workflowEngine from '../services/workflowEngine.service.js';
import * as workflowRuleService from '../services/workflowRule.service.js';
import { runScheduledSweep } from '../jobs/automationScheduler.js';
import {
  validateCreateWorkflowInput,
  validateDryRunInput,
  validateObjectId,
  validateUpdateWorkflowInput,
} from '../validators/workflow.validator.js';

export const createRule = async (req, res, next) => {
  try {
    const input = validateCreateWorkflowInput(req.body);
    const rule = await workflowRuleService.createRule(input, req.user);
    res.status(201).json({
      success: true,
      message: 'Workflow rule created successfully.',
      data: { rule },
    });
  } catch (error) {
    next(error);
  }
};

export const listRules = async (_req, res, next) => {
  try {
    const rules = await workflowRuleService.listRules();
    res.status(200).json({
      success: true,
      data: { rules },
    });
  } catch (error) {
    next(error);
  }
};

export const getRuleById = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'rule ID');
    const result = await workflowRuleService.getRuleById(id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateRule = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'rule ID');
    const updates = validateUpdateWorkflowInput(req.body);
    const rule = await workflowRuleService.updateRule(id, updates, req.user);
    res.status(200).json({
      success: true,
      message: 'Workflow rule updated successfully.',
      data: { rule },
    });
  } catch (error) {
    next(error);
  }
};

export const toggleRule = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'rule ID');
    const rule = await workflowRuleService.toggleRule(id, req.user);
    res.status(200).json({
      success: true,
      message: `Workflow rule ${rule.isActive ? 'activated' : 'deactivated'}.`,
      data: { rule },
    });
  } catch (error) {
    next(error);
  }
};

export const dryRunRule = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'rule ID');
    const input = validateDryRunInput(req.body);
    const result = await workflowEngine.dryRunRule(id, input);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const listExecutions = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'rule ID');
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const result = await workflowRuleService.listRuleExecutions(id, { page, limit });
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const runSlaSweep = async (_req, res, next) => {
  try {
    const result = await runScheduledSweep();
    res.status(200).json({
      success: true,
      message: result.skipped ? 'Sweep already in progress.' : 'SLA and retry sweep completed.',
      data: result.skipped
        ? { skipped: true, slaResult: {}, retryResult: {} }
        : { slaResult: result.slaResult, retryResult: result.retryResult },
    });
  } catch (error) {
    next(error);
  }
};
