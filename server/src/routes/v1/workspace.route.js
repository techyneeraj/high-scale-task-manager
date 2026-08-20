const express = require('express');
const workspaceController = require('../../controllers/workspace.controller');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { requireWorkspaceRole } = require('../../middleware/rbac');
const {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  addMemberSchema,
  updateMemberRoleSchema,
} = require('../../validators/workspace.validator');

const router = express.Router();

// All workspace operations require user authentication
router.use(authenticate);

// Workspace CRUD
router.post('/', validate(createWorkspaceSchema), workspaceController.createWorkspace);
router.get('/', workspaceController.getUserWorkspaces);

router.get(
  '/:id',
  requireWorkspaceRole(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  workspaceController.getWorkspaceById
);
router.patch(
  '/:id',
  requireWorkspaceRole(['OWNER', 'ADMIN']),
  validate(updateWorkspaceSchema),
  workspaceController.updateWorkspace
);
router.delete(
  '/:id',
  requireWorkspaceRole(['OWNER']),
  workspaceController.deleteWorkspace
);

// Workspace Membership management
router.post(
  '/:id/members',
  requireWorkspaceRole(['OWNER', 'ADMIN']),
  validate(addMemberSchema),
  workspaceController.addWorkspaceMember
);
router.get(
  '/:id/members',
  requireWorkspaceRole(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  workspaceController.getWorkspaceMembers
);
router.patch(
  '/:id/members/:userId',
  requireWorkspaceRole(['OWNER', 'ADMIN']),
  validate(updateMemberRoleSchema),
  workspaceController.updateWorkspaceMemberRole
);
router.delete(
  '/:id/members/:userId',
  requireWorkspaceRole(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  workspaceController.removeWorkspaceMember
);

// Mount projects router as sub-resource of workspaces
const projectRouter = require('./project.route');
router.use('/:workspaceId/projects', projectRouter);

module.exports = router;
