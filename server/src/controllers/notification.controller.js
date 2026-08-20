const notificationService = require('../services/notification.service');
const { sendSuccess } = require('../utils/response');

class NotificationController {
  /**
   * List paginated notifications for current user
   */
  getNotifications = async (req, res, next) => {
    try {
      const recipientId = req.user._id;
      const queryFilters = req.query;

      const result = await notificationService.getUserNotifications(recipientId, queryFilters);
      return sendSuccess(res, 200, 'Notifications retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Mark a notification as read
   */
  markAsRead = async (req, res, next) => {
    try {
      const notificationId = req.params.id;
      const recipientId = req.user._id;

      const notification = await notificationService.markAsRead(notificationId, recipientId);
      return sendSuccess(res, 200, 'Notification marked as read', notification);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Mark all user notifications as read
   */
  markAllAsRead = async (req, res, next) => {
    try {
      const recipientId = req.user._id;

      await notificationService.markAllUserNotificationsAsRead(recipientId);
      return sendSuccess(res, 200, 'All notifications marked as read');
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new NotificationController();
