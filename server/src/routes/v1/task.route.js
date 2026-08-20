const express = require('express');
const taskController = require('../../controllers/task.controller');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { requireProjectPermission, requireTaskPermission } = require('../../middleware/rbac');
const {
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  statusTaskSchema,
  priorityTaskSchema,
  moveTaskSchema,
  taskListQuerySchema,
} = require('../../validators/task.validator');

const router = express.Router({ mergeParams: true });

router.use(authenticate);

// Project-scoped task endpoints
// (Mounted in project router at '/:projectId/tasks')
router.post(
  '/',
  requireProjectPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(createTaskSchema),
  taskController.createTask
);

router.get(
  '/',
  requireProjectPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  validate(taskListQuerySchema),
  taskController.getProjectTasks
);

// Task-scoped endpoints
// (Mounted in app.js at '/api/v1/tasks')
router.get(
  '/:id',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  taskController.getTaskById
);

router.patch(
  '/:id',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(updateTaskSchema),
  taskController.updateTask
);

router.delete(
  '/:id',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  taskController.deleteTask
);

router.patch(
  '/:id/assign',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(assignTaskSchema),
  taskController.assignTask
);

router.patch(
  '/:id/status',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(statusTaskSchema),
  taskController.updateStatus
);

router.patch(
  '/:id/priority',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(priorityTaskSchema),
  taskController.updatePriority
);

router.patch(
  '/:id/move',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(moveTaskSchema),
  taskController.moveTask
);

// Mount comment sub-router
const commentRouter = require('./comment.route');
router.use('/:taskId/comments', commentRouter);

// Mount activity sub-router
const activityRouter = require('./activity.route');
router.use('/:taskId/activities', activityRouter);

module.exports = router;
