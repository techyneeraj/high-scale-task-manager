const express = require('express');
const commentController = require('../../controllers/comment.controller');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { requireTaskPermission, requireCommentPermission } = require('../../middleware/rbac');
const {
  createCommentSchema,
  updateCommentSchema,
} = require('../../validators/comment.validator');

const router = express.Router({ mergeParams: true });

router.use(authenticate);

// Task-scoped comment endpoints
// (Mounted in task router at '/:taskId/comments')
router.post(
  '/',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER']),
  validate(createCommentSchema),
  commentController.addComment
);

router.get(
  '/',
  requireTaskPermission(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
  commentController.getTaskComments
);

// Comment-scoped endpoints
// (Mounted in app.js at '/api/v1/comments')
router.patch(
  '/:id',
  requireCommentPermission('edit'),
  validate(updateCommentSchema),
  commentController.updateComment
);

router.delete(
  '/:id',
  requireCommentPermission('delete'),
  commentController.deleteComment
);

module.exports = router;
