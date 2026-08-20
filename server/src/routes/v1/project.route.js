const express = require('express');
const projectController = require('../../controllers/project.controller');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { requireWorkspaceRole, requireProjectPermission } = require('../../middleware/rbac');
const {
  createProjectSchema,
  updateProjectSchema,
} = require('../../validators/project.validator');

// mergeParams is set to true to pull parameters (like :workspaceId) from parent routers
const router = express.Router({ mergeParams: true });

router.use(authenticate);

// Workspace-scoped project endpoints
// (Mounted in workspace router at '/:workspaceId/projects')
router.post(
  '/',
  requireWorkspaceRole(['OWNER', 'ADMIN']),
  validate(createProjectSchema),
  projectController.createProject
);

router.get(
  '/',
  requireWorkspaceRole(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  projectController.getWorkspaceProjects
);

// Project-scoped endpoints
// (Mounted in app.js at '/api/v1/projects')
router.get(
  '/:id',
  requireProjectPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  projectController.getProjectById
);

router.patch(
  '/:id',
  requireProjectPermission(['OWNER', 'ADMIN']),
  validate(updateProjectSchema),
  projectController.updateProject
);

router.delete(
  '/:id',
  requireProjectPermission(['OWNER', 'ADMIN']),
  projectController.deleteProject
);

router.get(
  '/:id/presence',
  requireProjectPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  projectController.getProjectPresence
);

// Mount task router as sub-resource of projects
const taskRouter = require('./task.route');
router.use('/:projectId/tasks', taskRouter);

// Mount activity sub-router as sub-resource of projects
const activityRouter = require('./activity.route');
router.use('/:projectId/activities', activityRouter);

module.exports = router;
