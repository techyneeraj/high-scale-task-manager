const { z } = require('zod');

const numberPreprocess = (val) => {
  if (typeof val === 'string') {
    const num = parseInt(val, 10);
    return isNaN(num) ? undefined : num;
  }
  return val;
};

const booleanPreprocess = (val) => {
  if (val === 'true') return true;
  if (val === 'false') return false;
  return undefined;
};

const notificationQuerySchema = z.object({
  query: z.object({
    page: z.preprocess(numberPreprocess, z.number().int().min(1)).optional().default(1),
    limit: z.preprocess(numberPreprocess, z.number().int().min(1)).optional().default(20),
    isRead: z.preprocess(booleanPreprocess, z.boolean().optional()),
  }),
});

module.exports = {
  notificationQuerySchema,
};
