const Comment = require('../models/Comment');

class CommentRepository {
  /**
   * Create a new task comment
   */
  async create(commentData) {
    const comment = new Comment(commentData);
    return comment.save();
  }

  /**
   * Find comment by ID
   */
  async findById(id) {
    return Comment.findById(id);
  }

  /**
   * Find all comments on a task, populated with author details
   */
  async findByTaskId(taskId) {
    return Comment.find({ task: taskId })
      .populate('user', 'name email avatar')
      .sort({ createdAt: 1, _id: 1 }); // Comments are chronologically ordered
  }

  /**
   * Update comment content by ID
   */
  async updateById(id, updateData) {
    return Comment.findByIdAndUpdate(id, updateData, { new: true }).populate('user', 'name email avatar');
  }

  /**
   * Delete comment by ID
   */
  async deleteById(id) {
    return Comment.findByIdAndDelete(id);
  }

  /**
   * Delete all comments of a task (cascade helper)
   */
  async deleteManyByTaskId(taskId) {
    return Comment.deleteMany({ task: taskId });
  }
}

module.exports = new CommentRepository();
