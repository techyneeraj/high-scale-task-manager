const Task = require('../models/Task');

class TaskRepository {
  /**
   * Create a task
   */
  async create(taskData) {
    const task = new Task(taskData);
    return task.save();
  }

  /**
   * Find task by ID
   */
  async findById(id) {
    return Task.findById(id);
  }

  /**
   * Find task by ID and populate details
   */
  async findByIdWithDetails(id) {
    return Task.findById(id)
      .populate('assignee', 'name email avatar')
      .populate('reporter', 'name email avatar')
      .populate('parentTask', 'taskNumber title status priority');
  }

  /**
   * Get highest taskNumber currently assigned within a project
   */
  async findMaxTaskNumber(projectId) {
    const lastTask = await Task.findOne({ project: projectId })
      .sort({ taskNumber: -1 })
      .select('taskNumber');
    return lastTask ? lastTask.taskNumber : 0;
  }

  /**
   * Get highest position in a given status column for a project
   */
  async findMaxPositionInStatus(projectId, status) {
    const lastTask = await Task.findOne({ project: projectId, status })
      .sort({ position: -1 })
      .select('position');
    return lastTask ? lastTask.position : 0;
  }

  /**
   * Query tasks with pagination, search, filters, and sort options
   */
  async findPaginatedTasks(projectId, filter, options) {
    const page = parseInt(options.page || 1, 10);
    const limit = parseInt(options.limit || 20, 10);
    const skip = (page - 1) * limit;

    const sortField = options.sortBy || 'position';
    const sortOrder = options.order === 'desc' ? -1 : 1;
    const sort = { [sortField]: sortOrder };

    // Execute query
    const tasks = await Task.find({ project: projectId, ...filter })
      .populate('assignee', 'name email avatar')
      .populate('reporter', 'name email avatar')
      .sort(sort)
      .skip(skip)
      .limit(limit);

    // Get total count
    const total = await Task.countDocuments({ project: projectId, ...filter });
    const totalPages = Math.ceil(total / limit);

    return {
      tasks,
      page,
      limit,
      total,
      totalPages,
    };
  }

  /**
   * Update task by ID
   */
  async updateById(id, updateData) {
    return Task.findByIdAndUpdate(id, updateData, { new: true })
      .populate('assignee', 'name email avatar')
      .populate('reporter', 'name email avatar');
  }

  /**
   * Delete task by ID
   */
  async deleteById(id) {
    return Task.findByIdAndDelete(id);
  }

  /**
   * Delete all subtasks of a parent task
   */
  async deleteSubtasks(parentTaskId) {
    return Task.deleteMany({ parentTask: parentTaskId });
  }
}

module.exports = new TaskRepository();
