import User from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { verifyToken } from '../utils/jwt.js';

const extractToken = (req) => {
  // Prefer explicit Authorization: Bearer header so a stale cookie cannot shadow a fresh API token.
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string') {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  if (req.cookies && req.cookies[env.cookieName]) {
    return req.cookies[env.cookieName];
  }

  return null;
};

export const authenticateUser = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError('Authentication required. Please log in.', 401);
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      throw new AppError('User associated with this token no longer exists.', 401);
    }

    if (!user.isActive) {
      throw new AppError('Your account is inactive. Please contact an administrator.', 403);
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(new AppError('Access denied. Insufficient permissions.', 403));
  }

  return next();
};
