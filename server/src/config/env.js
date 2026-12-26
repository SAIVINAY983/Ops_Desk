import dotenv from 'dotenv';

dotenv.config();

const parseRequiredEnv = (name) => {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
};

const parseBooleanEnv = (name, defaultValue) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error(`Invalid boolean value for ${name}: "${raw}". Expected "true" or "false".`);
};

const parseSameSiteEnv = (nodeEnv) => {
  const defaultSameSite = nodeEnv === 'production' ? 'none' : 'lax';
  const raw = (process.env.COOKIE_SAME_SITE || defaultSameSite).trim().toLowerCase();
  if (!['strict', 'lax', 'none'].includes(raw)) {
    throw new Error(`Invalid COOKIE_SAME_SITE: "${raw}". Expected "strict", "lax", or "none".`);
  }
  return raw;
};

const parseAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (origins.length === 0) {
    throw new Error('CLIENT_URL must contain at least one valid origin.');
  }
  return origins;
};

const nodeEnv = (process.env.NODE_ENV || 'development').trim();
const cookieSameSite = parseSameSiteEnv(nodeEnv);
const cookieSecure = parseBooleanEnv('COOKIE_SECURE', nodeEnv === 'production');

if (cookieSameSite === 'none' && !cookieSecure) {
  throw new Error('Invalid cookie configuration: COOKIE_SAME_SITE="none" requires COOKIE_SECURE="true".');
}

const parsePositiveInt = (name, defaultValue) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive integer for ${name}: "${raw}".`);
  }
  return parsed;
};

const parseNonNegativeInt = (name, defaultValue) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid non-negative integer for ${name}: "${raw}".`);
  }
  return parsed;
};

export const env = {
  nodeEnv,
  demoMode: parseBooleanEnv('DEMO_MODE', false),
  port: Number(process.env.PORT) || 5000,
  allowedOrigins: parseAllowedOrigins(),
  trustProxy: parseNonNegativeInt('TRUST_PROXY', nodeEnv === 'production' ? 1 : 0),
  cookieName: (process.env.COOKIE_NAME || 'opsdesk_token').trim(),
  csrfCookieName: (process.env.CSRF_COOKIE_NAME || 'opsdesk_csrf').trim(),
  cookieSameSite,
  cookieSecure,
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '7d').trim(),
  rateLimitWindowMs: parsePositiveInt('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  apiRateLimitMax: parsePositiveInt('API_RATE_LIMIT_MAX', 300),
  loginRateLimitMax: parsePositiveInt('LOGIN_RATE_LIMIT_MAX', 20),
  registerRateLimitMax: parsePositiveInt('REGISTER_RATE_LIMIT_MAX', 10),
  dbMaxPoolSize: parsePositiveInt('DB_MAX_POOL_SIZE', 20),
  dbMinPoolSize: parseNonNegativeInt('DB_MIN_POOL_SIZE', 2),
  get mongodbUri() {
    return parseRequiredEnv('MONGODB_URI');
  },
  get jwtSecret() {
    const secret = parseRequiredEnv('JWT_SECRET');
    if (secret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long.');
    }
    return secret;
  },
  get csrfSecret() {
    const raw = process.env.CSRF_SECRET;
    if (raw && raw.trim()) {
      if (raw.trim().length < 32) {
        throw new Error('CSRF_SECRET must be at least 32 characters long.');
      }
      return raw.trim();
    }
    return this.jwtSecret;
  },
};
