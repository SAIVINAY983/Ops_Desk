import { env } from '../config/env.js';
import { parseDurationToMs } from '../utils/jwt.js';
import { validateLoginInput, validateRegisterInput } from '../validators/auth.validator.js';
import * as authService from '../services/auth.service.js';
import {
  createSignedCsrfToken,
  getCsrfCookieOptions,
  isValidSignedCsrfToken,
} from '../middleware/csrf.middleware.js';

const getAuthCookieOptions = () => ({
  httpOnly: true,
  sameSite: env.cookieSameSite,
  secure: env.cookieSecure,
  maxAge: parseDurationToMs(env.jwtExpiresIn),
  path: '/',
});

const getClearAuthCookieOptions = () => ({
  httpOnly: true,
  sameSite: env.cookieSameSite,
  secure: env.cookieSecure,
  path: '/',
});

export const getCsrfToken = (req, res) => {
  const existing = req.cookies?.[env.csrfCookieName];
  const csrfToken = isValidSignedCsrfToken(existing) ? existing : createSignedCsrfToken();

  res.cookie(env.csrfCookieName, csrfToken, getCsrfCookieOptions());
  res.status(200).json({
    success: true,
    data: { csrfToken },
  });
};

export const register = async (req, res, next) => {
  try {
    const input = validateRegisterInput(req.body);
    const { user, token } = await authService.registerEmployee(input);

    res.cookie(env.cookieName, token, getAuthCookieOptions());
    res.status(201).json({
      success: true,
      message: 'Employee registered successfully.',
      data: { user, token },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const input = validateLoginInput(req.body);
    const { user, token } = await authService.loginUser(input);

    res.cookie(env.cookieName, token, getAuthCookieOptions());
    res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: { user, token },
    });
  } catch (error) {
    next(error);
  }
};

export const logout = (_req, res) => {
  res.clearCookie(env.cookieName, getClearAuthCookieOptions());

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};

export const getMe = async (req, res, next) => {
  try {
    const user = await authService.getCurrentUser(req.user._id);
    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};
