import User, { USER_ROLES } from '../models/User.js';
import WorkflowExecution from '../models/WorkflowExecution.js';
import WorkflowRule from '../models/WorkflowRule.js';
import { AppError } from '../utils/AppError.js';

const validateActionReferences = async (actions) => {
  for (const action of actions) {
    if (action.type === 'ASSIGN_ENGINEER') {
      const engineer = await User.findById(action.params.engineerId);
      if (!engineer || !engineer.isActive || engineer.role !== USER_ROLES.ENGINEER) {
        throw new AppError('ASSIGN_ENGINEER action requires an active ENGINEER user.', 400);
      }
    }
    if (action.type === 'CREATE_NOTIFICATION' && action.params.recipientId) {
      const recipient = await User.findById(action.params.recipientId);
      if (!recipient || !recipient.isActive) {
        throw new AppError('Notification recipient must be an active user.', 400);
      }
    }
  }
};

export const createRule = async (input, adminUser) => {
  await validateActionReferences(input.actions);
  return WorkflowRule.create({
    ...input,
    createdBy: adminUser._id,
    updatedBy: adminUser._id,
  });
};

export const listRules = async () =>
  WorkflowRule.find()
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 });

export const getRuleById = async (ruleId) => {
  const rule = await WorkflowRule.findById(ruleId).populate('createdBy', 'name email');
  if (!rule) {
    throw new AppError('Workflow rule not found.', 404);
  }
  const executions = await WorkflowExecution.find({ rule: rule._id })
    .sort({ createdAt: -1 })
    .limit(20);
  return { rule, executions };
};

export const updateRule = async (ruleId, updates, adminUser) => {
  const rule = await WorkflowRule.findById(ruleId);
  if (!rule) {
    throw new AppError('Workflow rule not found.', 404);
  }

  if (updates.actions) {
    await validateActionReferences(updates.actions);
  }

  Object.assign(rule, updates, { updatedBy: adminUser._id });
  await rule.save();
  return rule;
};

export const toggleRule = async (ruleId, adminUser) => {
  const rule = await WorkflowRule.findById(ruleId);
  if (!rule) {
    throw new AppError('Workflow rule not found.', 404);
  }
  rule.isActive = !rule.isActive;
  rule.updatedBy = adminUser._id;
  await rule.save();
  return rule;
};

export const listRuleExecutions = async (ruleId, { page = 1, limit = 20 } = {}) => {
  const rule = await WorkflowRule.findById(ruleId);
  if (!rule) {
    throw new AppError('Workflow rule not found.', 404);
  }

  const skip = (page - 1) * limit;
  const [executions, totalRecords] = await Promise.all([
    WorkflowExecution.find({ rule: rule._id }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    WorkflowExecution.countDocuments({ rule: rule._id }),
  ]);

  return {
    executions,
    pagination: {
      totalRecords,
      currentPage: page,
      totalPages: Math.ceil(totalRecords / limit) || 1,
      limit,
    },
  };
};
