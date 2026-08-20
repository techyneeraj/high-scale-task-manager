const notificationRepository = require('../repositories/notification.repository');
const socketHelper = require('../config/socket');
const { NotFoundError, ForbiddenError } = require('../utils/errors');

class NotificationService {
  /**
   * Trigger a new notification (safe non-blocking async execution)
   */
  async createNotification({ recipientId, senderId, type, workspaceId, projectId, taskId, metadata }) {
    try {
      // Do not send notifications to the trigger actor themselves
      if (recipientId.toString() === senderId.toString()) {
        return;
      }

      const notification = await notificationRepository.create({
        recipient: recipientId,
        sender: senderId,
        type,
        workspace: workspaceId,
        project: projectId,
        task: taskId || undefined,
        metadata: metadata || {},
      });

      // Populate sender and task details for real-time dispatching
      const populatedNotification = await notificationRepository.updateById(notification._id, {});

      // Dispatch live Socket.IO update directly to recipient user room
      socketHelper.emitToUser(recipientId, 'notification:received', populatedNotification);
    } catch (error) {
      console.error(`[Notification Trigger Error] Failed to create notification [${type}]: ${error.message}`);
    }
  }

  /**
   * List paginated notifications for current user
   */
  async getUserNotifications(recipientId, queryFilters) {
    const filter = {};
    if (queryFilters.isRead !== undefined) {
      filter.isRead = queryFilters.isRead;
    }

    const options = {
      page: queryFilters.page,
      limit: queryFilters.limit,
    };

    return notificationRepository.findPaginatedByRecipient(recipientId, filter, options);
  }

  /**
   * Mark a specific notification as read (with ownership verify)
   */
  async markAsRead(notificationId, recipientId) {
    const notification = await notificationRepository.findById(notificationId);
    if (!notification) {
      throw new NotFoundError('Notification not found', 'NOTIFICATION_NOT_FOUND');
    }

    if (notification.recipient.toString() !== recipientId.toString()) {
      throw new ForbiddenError(
        'You are not permitted to access this notification',
        'FORBIDDEN_NOTIFICATION_ACCESS'
      );
    }

    return notificationRepository.updateById(notificationId, { isRead: true });
  }

  /**
   * Mark all unread user notifications as read
   */
  async markAllUserNotificationsAsRead(recipientId) {
    await notificationRepository.markAllAsRead(recipientId);
    return { success: true };
  }

  /**
   * Cleanup utility when tasks are deleted
   */
  async deleteTaskNotifications(taskId) {
    return notificationRepository.deleteManyByTaskId(taskId);
  }
}

module.exports = new NotificationService();
