const { AppError } = require('../utils/errors');
const { sendError } = require('../utils/response');
const config = require('../config');

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode;
  let message = err.message;
  let errorCode = err.errorCode;
  let details = err.details || null;

  // Handle standard MongoDB / Mongoose errors
  if (err.name === 'ValidationError') {
    statusCode = 422;
    message = 'Validation Error';
    errorCode = 'VALIDATION_ERROR';
    details = Object.keys(err.errors).reduce((acc, key) => {
      acc[key] = err.errors[key].message;
      return acc;
    }, {});
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid formatted field: ${err.path}`;
    errorCode = 'INVALID_FORMAT';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'Resource already exists';
    errorCode = 'DUPLICATE_KEY';
    details = err.keyValue;
  }

  // Set default values if not explicitly set
  if (!statusCode) statusCode = 500;
  if (!message) message = 'Internal Server Error';
  if (!errorCode) errorCode = 'INTERNAL_SERVER_ERROR';

  // Log error (exclude verbose output in silent test suite runs if preferred)
  if (config.env !== 'test') {
    console.error(`[API Error] [${req.method}] ${req.originalUrl} - Status: ${statusCode} - Code: ${errorCode} - Message: ${message}`);
    if (statusCode === 500 || config.env === 'development') {
      console.error(err.stack);
    }
  }

  // Do not leak stack trace or implementation details in production for unhandled server errors
  if (config.env === 'production' && statusCode === 500) {
    message = 'Internal server error';
  }

  return sendError(res, statusCode, message, errorCode, details);
};

module.exports = errorHandler;
