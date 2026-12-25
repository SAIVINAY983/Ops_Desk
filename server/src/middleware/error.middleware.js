const TRANSIENT_DB_ERROR_NAMES = new Set([
  'MongoNetworkError',
  'MongoServerSelectionError',
  'MongooseServerSelectionError',
  'MongoTimeoutError',
]);

export const notFoundHandler = (req, _res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

export const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details || undefined;

  if (TRANSIENT_DB_ERROR_NAMES.has(err.name)) {
    statusCode = 503;
    message = 'Database service is temporarily unavailable. Please try again shortly.';
    details = undefined;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const messages = Object.values(err.errors).map((e) => e.message);
    message = messages[0] || 'Validation failed.';
    details = messages;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message =
      field === 'ticket'
        ? 'Feedback has already been submitted for this ticket.'
        : `A record with this ${field} already exists.`;
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  }

  if (statusCode >= 500) {
    console.error('[ServerError]', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      name: err.name,
      message: err.message,
      stack: err.stack,
    });

    if (statusCode === 500 && !err.isOperational) {
      message = 'Internal Server Error';
      details = undefined;
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details }),
  });
};
