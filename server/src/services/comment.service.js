const commentRepository = require('../repositories/comment.repository');
const taskRepository = require('../repositories/task.repository');
const activityService = require('./activity.service');
const notificationService = require('./notification.service');
const socketHelper = require('../config/socket');
const { NotFoundError } = require('../utils/errors');

class CommentService {
  /**
   * Add a comment to a task
   */
  async addComment(taskId, content, userId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    const comment = await commentRepository.create({
      task: taskId,
      user: userId,
      content,
    });

    // Populate user profile details for frontend display
    const populatedComment = await commentRepository.updateById(comment._id, {});

    // Log COMMENT_ADDED activity
    await activityService.logActivity({
      workspaceId: task.workspace,
      projectId: task.project,
      taskId: task._id,
      userId,
      type: 'COMMENT_ADDED',
      metadata: {
        commentId: comment._id,
        taskNumber: task.taskNumber,
        taskTitle: task.title,
        contentPreview: content.length > 50 ? `${content.substring(0, 50)}...` : content,
      },
    });

    // Send notifications to assignee and reporter (excluding self)
    if (task.assignee) {
      await notificationService.createNotification({
        recipientId: task.assignee,
        senderId: userId,
        type: 'COMMENT_ADDED',
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        metadata: {
          taskNumber: task.taskNumber,
          taskTitle: task.title,
          commentId: comment._id,
        },
      });
    }

    if (task.reporter && task.reporter.toString() !== (task.assignee ? task.assignee.toString() : '')) {
      await notificationService.createNotification({
        recipientId: task.reporter,
        senderId: userId,
        type: 'COMMENT_ADDED',
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        metadata: {
          taskNumber: task.taskNumber,
          taskTitle: task.title,
          commentId: comment._id,
        },
      });
    }

    // Emit live Socket.IO update to the task comment channel
    socketHelper.emitToTask(taskId, 'comment:added', populatedComment);

    return populatedComment;
  }

  /**
   * Get all comments on a task
   */
  async getCommentsForTask(taskId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }
    return commentRepository.findByTaskId(taskId);
  }

  /**
   * Update comment text content
   */
  async updateComment(commentId, content) {
    return commentRepository.updateById(commentId, {
      content,
      edited: true,
    });
  }

  /**
   * Delete comment by ID
   */
  async deleteComment(commentId) {
    return commentRepository.deleteById(commentId);
  }
}

module.exports = new CommentService();
