import mongoose from 'mongoose';
import * as userService from '../services/user.service.js';
import { AppError } from '../utils/AppError.js';

export const listUsers = async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.role) filters.role = String(req.query.role).trim().toUpperCase();
    if (req.query.isActive === 'true') filters.isActive = true;
    if (req.query.isActive === 'false') filters.isActive = false;

    const users = await userService.getAllUsers(filters);
    res.status(200).json({
      success: true,
      data: { users },
    });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid user ID.', 400);
    }
    const { role, isActive } = req.body || {};
    if (role === undefined && isActive === undefined) {
      throw new AppError('Provide role or isActive to update.', 400);
    }

    const user = await userService.updateUserByAdmin(req.params.id, { role, isActive }, req.user);
    res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};
