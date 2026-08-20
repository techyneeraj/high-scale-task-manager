const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const dateSchema = z.preprocess((val) => {
  if (typeof val === 'string' && val.trim() !== '') return new Date(val);
  if (val instanceof Date) return val;
  return undefined;
}, z.date().optional());

const numberPreprocess = (val) => {
  if (typeof val === 'string') {
    const num = parseInt(val, 10);
    return isNaN(num) ? undefined : num;
  }
  return val;
};

const createTaskSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Task title is required').max(150, 'Title cannot exceed 150 characters'),
    description: z.string().optional().default(''),
    status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).optional().default('TODO'),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional().default('MEDIUM'),
    assignee: z.string().regex(objectIdRegex, 'Invalid assignee ID format').nullable().optional(),
    labels: z.array(z.string().trim()).optional().default([]),
    dueDate: dateSchema,
    parentTask: z.string().regex(objectIdRegex, 'Invalid parent task ID format').optional(),
  }),
});

const updateTaskSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(150).optional(),
    description: z.string().optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    assignee: z.string().regex(objectIdRegex, 'Invalid assignee ID format').nullable().optional(),
    labels: z.array(z.string().trim()).optional(),
    dueDate: dateSchema,
  }),
});

const assignTaskSchema = z.object({
  body: z.object({
    assigneeId: z.string().regex(objectIdRegex, 'Invalid assignee ID format').nullable(),
  }),
});

const statusTaskSchema = z.object({
  body: z.object({
    status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'], {
      errorMap: () => ({ message: 'Status must be TODO, IN_PROGRESS, IN_REVIEW, or DONE' }),
    }),
  }),
});

const priorityTaskSchema = z.object({
  body: z.object({
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT'], {
      errorMap: () => ({ message: 'Priority must be LOW, MEDIUM, HIGH, or URGENT' }),
    }),
  }),
});

const moveTaskSchema = z.object({
  body: z.object({
    status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'], {
      errorMap: () => ({ message: 'Status must be TODO, IN_PROGRESS, IN_REVIEW, or DONE' }),
    }),
    position: z.number({
      required_error: 'Position number is required',
    }),
  }),
});

const taskListQuerySchema = z.object({
  query: z.object({
    page: z.preprocess(numberPreprocess, z.number().int().min(1)).optional().default(1),
    limit: z.preprocess(numberPreprocess, z.number().int().min(1)).optional().default(20),
    search: z.string().optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    assignee: z.string().regex(objectIdRegex, 'Invalid assignee ID format').optional(),
    labels: z.string().optional(),
    sortBy: z.enum(['position', 'createdAt', 'dueDate', 'priority', 'taskNumber']).optional().default('position'),
    order: z.enum(['asc', 'desc']).optional().default('asc'),
  }),
});

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  statusTaskSchema,
  priorityTaskSchema,
  moveTaskSchema,
  taskListQuerySchema,
};
