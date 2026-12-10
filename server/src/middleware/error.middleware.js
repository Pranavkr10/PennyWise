const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { env } = require('../config/env');

function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/** Normalises every error into { success: false, message, errors }. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Something went wrong';
  let errors = err.errors && Array.isArray(err.errors) ? err.errors : [];

  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors[0]?.message || 'Validation failed';
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.includes('email')
      ? 'An account with this email already exists'
      : 'A record with these details already exists';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON in request body';
  } else if (!(err instanceof AppError) && statusCode >= 500) {
    // Unknown error: log it, but never leak internals to the client.
    if (!env.isTest) console.error(err);
    message = env.isProduction ? 'Internal server error' : message;
  }

  res.status(statusCode).json({ success: false, message, errors });
}

module.exports = { notFound, errorHandler };
