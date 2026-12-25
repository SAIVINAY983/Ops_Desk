import { AppError } from '../utils/AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-\\[\]/~`+=;']).{8,}$/;
const MAX_BCRYPT_PASSWORD_BYTES = 72;

export const isStrongPassword = (password) => {
  if (typeof password !== 'string') return false;
  if (Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES) return false;
  return STRONG_PASSWORD_REGEX.test(password);
};

export const validateRegisterInput = (body = {}) => {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || name.length < 2 || name.length > 100) {
    errors.push('Name must be between 2 and 100 characters.');
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.push('A valid email address is required.');
  }

  if (typeof password === 'string' && Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES) {
    errors.push('Password cannot exceed 72 bytes.');
  } else if (!isStrongPassword(password)) {
    errors.push(
      'Password must be at least 8 characters (max 72 bytes) and include uppercase, lowercase, a number, and a special character.'
    );
  }

  if (errors.length > 0) {
    throw new AppError(errors[0], 400, errors);
  }

  return { name, email, password };
};

export const validateLoginInput = (body = {}) => {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !EMAIL_REGEX.test(email) || !password) {
    throw new AppError('Valid email and password are required.', 400);
  }

  return { email, password };
};
