import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';

export const registerEmployee = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // Always enforce EMPLOYEE role for public registration regardless of client payload.
  const user = await User.create({
    name,
    email,
    password,
    role: USER_ROLES.EMPLOYEE,
  });

  const token = signToken({ id: user._id.toString(), role: user.role });

  return { user: user.toJSON(), token };
};

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account is inactive. Please contact an administrator.', 403);
  }

  const token = signToken({ id: user._id.toString(), role: user.role });

  return { user: user.toJSON(), token };
};

export const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw new AppError('Authenticated user no longer exists or is inactive.', 401);
  }
  return user.toJSON();
};
