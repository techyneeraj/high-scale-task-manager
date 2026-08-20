const express = require('express');
const notificationController = require('../../controllers/notification.controller');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { notificationQuerySchema } = require('../../validators/notification.validator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  validate(notificationQuerySchema),
  notificationController.getNotifications
);

router.patch(
  '/read-all',
  notificationController.markAllAsRead
);

router.patch(
  '/:id/read',
  notificationController.markAsRead
);

module.exports = router;
