const Notification = require('../models/Notification');

class NotificationRepository {
  /**
   * Create a notification
   */
  async create(notificationData) {
    const notification = new Notification(notificationData);
    return notification.save();
  }

  /**
   * Find notification by ID
   */
  async findById(id) {
    return Notification.findById(id);
  }

  /**
   * Find paginated notifications for recipient
   */
  async findPaginatedByRecipient(recipientId, filter, options) {
    const page = parseInt(options.page || 1, 10);
    const limit = parseInt(options.limit || 20, 10);
    const skip = (page - 1) * limit;

    const notifications = await Notification.find({ recipient: recipientId, ...filter })
      .populate('sender', 'name email avatar')
      .populate('task', 'taskNumber title status priority')
      .populate('project', 'name key')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Notification.countDocuments({ recipient: recipientId, ...filter });
    const totalPages = Math.ceil(total / limit);

    return {
      notifications,
      page,
      limit,
      total,
      totalPages,
    };
  }

  /**
   * Update notification by ID
   */
  async updateById(id, updateData) {
    return Notification.findByIdAndUpdate(id, updateData, { new: true })
      .populate('sender', 'name email avatar')
      .populate('task', 'taskNumber title')
      .populate('project', 'name key');
  }

  /**
   * Mark all unread notifications as read for user
   */
  async markAllAsRead(recipientId) {
    return Notification.updateMany(
      { recipient: recipientId, isRead: false },
      { $set: { isRead: true } }
    );
  }

  /**
   * Delete all notifications of a task (cleanup helper)
   */
  async deleteManyByTaskId(taskId) {
    return Notification.deleteMany({ task: taskId });
  }
}

module.exports = new NotificationRepository();
