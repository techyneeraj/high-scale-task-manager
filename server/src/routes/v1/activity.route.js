const express = require('express');
const activityController = require('../../controllers/activity.controller');
const { authenticate } = require('../../middleware/auth');
const { requireProjectPermission, requireTaskPermission } = require('../../middleware/rbac');

const router = express.Router({ mergeParams: true });

router.use(authenticate);

// Dynamic GET '/' endpoint mapped based on whether it is project-scoped or task-scoped
router.get('/', (req, res, next) => {
  if (req.params.projectId) {
    return requireProjectPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'])(req, res, (err) => {
      if (err) return next(err);
      activityController.getProjectActivities(req, res, next);
    });
  }
  if (req.params.taskId) {
    return requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'])(req, res, (err) => {
      if (err) return next(err);
      activityController.getTaskActivities(req, res, next);
    });
  }
  return next();
});

module.exports = router;
