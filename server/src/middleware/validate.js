const { ValidationError } = require('../utils/errors');

/**
 * Reusable Express validation middleware using Zod schemas
 * @param {Object} schema - Zod validation schema
 */
const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    // Replace request parts with sanitized/parsed versions
    if (parsed.body) req.body = parsed.body;
    if (parsed.query) req.query = parsed.query;
    if (parsed.params) req.params = parsed.params;

    return next();
  } catch (error) {
    if (error.name === 'ZodError') {
      const details = error.errors.reduce((acc, curr) => {
        // e.g. path is ['body', 'email'] -> key is 'email'
        const key = curr.path.slice(1).join('.') || curr.path[0];
        acc[key] = curr.message;
        return acc;
      }, {});
      
      return next(new ValidationError('Validation failed', details));
    }
    
    return next(error);
  }
};

module.exports = validate;
