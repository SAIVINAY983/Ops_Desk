import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const JWT_ALGORITHM = 'HS256';

export const signToken = (payload) =>
  jwt.sign(payload, env.jwtSecret, {
    algorithm: JWT_ALGORITHM,
    expiresIn: env.jwtExpiresIn,
  });

export const verifyToken = (token) =>
  jwt.verify(token, env.jwtSecret, {
    algorithms: [JWT_ALGORITHM],
  });

export const parseDurationToMs = (duration) => {
  if (typeof duration === 'number') return duration * 1000;
  const match = String(duration || '').trim().match(/^(\d+)([smhd])$/i);
  if (!match) return 7 * 24 * 60 * 60 * 1000;

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
};
