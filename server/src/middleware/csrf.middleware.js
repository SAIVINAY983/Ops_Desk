import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const signNonce = (nonce) =>
  crypto.createHmac('sha256', env.csrfSecret).update(nonce).digest('hex');

export const createSignedCsrfToken = () => {
  const nonce = crypto.randomBytes(32).toString('hex');
  return `${nonce}.${signNonce(nonce)}`;
};

export const isValidSignedCsrfToken = (token) => {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [nonce, providedSig] = parts;
  if (!nonce || !providedSig) return false;

  const expectedSig = signNonce(nonce);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
};

export const getCsrfCookieOptions = () => ({
  httpOnly: false,
  sameSite: env.cookieSameSite,
  secure: env.cookieSecure,
  path: '/',
});

const hasBearerHeader = (req) =>
  typeof req.headers.authorization === 'string' && /^Bearer\s+\S+/i.test(req.headers.authorization);

export const verifyCsrfProtection = (req, _res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const hasAuthCookie = Boolean(req.cookies?.[env.cookieName]);
  // Pure Bearer-token API clients (without an auth cookie) are not vulnerable to ambient cookie CSRF.
  if (hasBearerHeader(req) && !hasAuthCookie) {
    return next();
  }

  const cookieToken = req.cookies?.[env.csrfCookieName];
  const headerToken = req.get('X-CSRF-Token');

  if (!cookieToken || !headerToken) {
    return next(new AppError('CSRF token missing.', 403));
  }

  if (
    !isValidSignedCsrfToken(cookieToken) ||
    !isValidSignedCsrfToken(headerToken)
  ) {
    return next(new AppError('Invalid CSRF token.', 403));
  }

  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return next(new AppError('Invalid CSRF token.', 403));
  }

  return next();
};
