const commentService = require('../services/comment.service');
const { sendSuccess } = require('../utils/response');

class CommentController {
  /**
   * Add a comment to a task
   */
  addComment = async (req, res, next) => {
    try {
      const taskId = req.params.taskId;
      const { content } = req.body;
      const userId = req.user._id;

      const comment = await commentService.addComment(taskId, content, userId);
      return sendSuccess(res, 201, 'Comment added successfully', comment);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List all comments belonging to a task
   */
  getTaskComments = async (req, res, next) => {
    try {
      const taskId = req.params.taskId;
      const comments = await commentService.getCommentsForTask(taskId);
      return sendSuccess(res, 200, 'Comments retrieved successfully', comments);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update comment text content
   */
  updateComment = async (req, res, next) => {
    try {
      const commentId = req.params.id;
      const { content } = req.body;

      const comment = await commentService.updateComment(commentId, content);
      return sendSuccess(res, 200, 'Comment updated successfully', comment);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete comment
   */
  deleteComment = async (req, res, next) => {
    try {
      const commentId = req.params.id;
      await commentService.deleteComment(commentId);
      return sendSuccess(res, 200, 'Comment deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new CommentController();
