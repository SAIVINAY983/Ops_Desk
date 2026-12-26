import User, { USER_ROLES } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const getProtectedDemoEmails = () =>
  new Set(
    [
      'employee.demo@opsdesk.local',
      'engineer.demo@opsdesk.local',
      'admin.demo@opsdesk.local',
      process.env.DEMO_EMPLOYEE_EMAIL,
      process.env.DEMO_ENGINEER_EMAIL,
      process.env.DEMO_ADMIN_EMAIL,
    ]
      .filter(Boolean)
      .map((e) => String(e).trim().toLowerCase())
  );

export const getAllUsers = async (filters = {}) => {
  const query = {};
  if (filters.role) {
    if (!Object.values(USER_ROLES).includes(filters.role)) {
      throw new AppError(`Invalid role filter: ${filters.role}`, 400);
    }
    query.role = filters.role;
  }
  if (filters.isActive !== undefined) {
    query.isActive = filters.isActive;
  }
  return User.find(query).sort({ createdAt: -1 });
};

export const updateUserByAdmin = async (targetUserId, updates, adminUser) => {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (env.demoMode && getProtectedDemoEmails().has(user.email)) {
    if (
      updates.isActive === false ||
      (updates.role !== undefined && updates.role !== user.role) ||
      updates.password !== undefined
    ) {
      throw new AppError(
        'Core demo accounts cannot be modified, deactivated, or have roles changed in demo mode.',
        403
      );
    }
  }

  if (String(user._id) === String(adminUser._id) && updates.isActive === false) {
    throw new AppError('You cannot deactivate your own administrator account.', 400);
  }

  if (updates.role !== undefined) {
    if (!Object.values(USER_ROLES).includes(updates.role)) {
      throw new AppError('Role must be EMPLOYEE, ENGINEER, or ADMIN.', 400);
    }
    user.role = updates.role;
  }

  if (updates.isActive !== undefined) {
    if (typeof updates.isActive !== 'boolean') {
      throw new AppError('isActive must be a boolean.', 400);
    }
    user.isActive = updates.isActive;
  }

  await user.save();
  return user.toJSON();
};

export const deleteUserByAdmin = async (targetUserId) => {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (env.demoMode && getProtectedDemoEmails().has(user.email)) {
    throw new AppError('Core demo accounts cannot be deleted in demo mode.', 403);
  }

  throw new AppError('User deletion is not supported.', 405);
};
