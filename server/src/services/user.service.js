import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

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
