const { z } = require('zod');

const createWorkspaceSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Workspace name is required').max(100, 'Workspace name cannot exceed 100 characters'),
    description: z.string().max(500, 'Description cannot exceed 500 characters').optional().default(''),
  }),
});

const updateWorkspaceSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Workspace name is required').max(100).optional(),
    description: z.string().max(500).optional(),
  }),
});

const addMemberSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format'),
    role: z.enum(['ADMIN', 'MEMBER', 'VIEWER'], {
      errorMap: () => ({ message: 'Role must be either ADMIN, MEMBER, or VIEWER' }),
    }),
  }),
});

const updateMemberRoleSchema = z.object({
  body: z.object({
    role: z.enum(['ADMIN', 'MEMBER', 'VIEWER'], {
      errorMap: () => ({ message: 'Role must be either ADMIN, MEMBER, or VIEWER' }),
    }),
  }),
});

module.exports = {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  addMemberSchema,
  updateMemberRoleSchema,
};
