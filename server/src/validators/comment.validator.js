const { z } = require('zod');

const createCommentSchema = z.object({
  body: z.object({
    content: z
      .string()
      .min(1, 'Comment content cannot be empty')
      .max(2000, 'Comment content cannot exceed 2000 characters'),
  }),
});

const updateCommentSchema = z.object({
  body: z.object({
    content: z
      .string()
      .min(1, 'Comment content cannot be empty')
      .max(2000, 'Comment content cannot exceed 2000 characters'),
  }),
});

module.exports = {
  createCommentSchema,
  updateCommentSchema,
};
