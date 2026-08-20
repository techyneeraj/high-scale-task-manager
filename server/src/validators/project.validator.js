const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const dateSchema = z.preprocess((val) => {
  if (typeof val === 'string' && val.trim() !== '') return new Date(val);
  if (val instanceof Date) return val;
  return undefined;
}, z.date().optional());

const createProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Project name is required').max(100, 'Project name cannot exceed 100 characters'),
    description: z.string().max(500, 'Description cannot exceed 500 characters').optional().default(''),
    key: z
      .string()
      .min(2, 'Project key must be at least 2 characters')
      .max(10, 'Project key cannot exceed 10 characters')
      .regex(/^[A-Z0-9]+$/, 'Project key must consist of uppercase alphanumeric characters only'),
    members: z.array(z.string().regex(objectIdRegex, 'Invalid member ID format')).optional().default([]),
    status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED']).optional().default('ACTIVE'),
    startDate: dateSchema,
    dueDate: dateSchema,
  }),
});

const updateProjectSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    members: z.array(z.string().regex(objectIdRegex, 'Invalid member ID format')).optional(),
    status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED']).optional(),
    startDate: dateSchema,
    dueDate: dateSchema,
  }),
});

module.exports = {
  createProjectSchema,
  updateProjectSchema,
};
