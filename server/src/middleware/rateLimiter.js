const rateLimit = require('express-rate-limit');
const config = require('../config');
const { RateLimitError } = require('../utils/errors');

/**
 * General API rate limiter: 100 requests per 15 minutes (higher in tests)
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.env === 'test' ? 10000 : 100, // Prevent test suite exhaustion
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new RateLimitError('Too many requests, please try again later.'));
  },
});

/**
 * Authentication endpoints rate limiter: 10 requests per 15 minutes (higher in tests)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.env === 'test' ? 10000 : 10, // Prevent test suite exhaustion
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new RateLimitError('Too many login attempts. Please try again after 15 minutes.'));
  },
});

module.exports = {
  apiLimiter,
  authLimiter,
};
