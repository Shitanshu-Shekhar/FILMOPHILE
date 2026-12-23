import { env } from '../config/env.js';

export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(', ');
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_ENTRY';
    message = 'A record with this unique value already exists.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'Invalid identifier format.';
  }

  const response = {
    success: false,
    code,
    message,
  };

  if (err.details) response.details = err.details;
  if (!env.isProd && statusCode >= 500 && !err.isOperational) {
    response.stack = err.stack;
  }

  if (statusCode >= 500 && !err.isOperational) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json(response);
};
