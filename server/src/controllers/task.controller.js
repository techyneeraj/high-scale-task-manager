const taskService = require('../services/task.service');
const { sendSuccess } = require('../utils/response');

class TaskController {
  /**
   * Create a new task or subtask
   */
  createTask = async (req, res, next) => {
    try {
      const projectId = req.params.projectId;
      const reporterId = req.user._id;
      const taskData = req.body;

      const task = await taskService.createTask(projectId, taskData, reporterId);
      return sendSuccess(res, 201, 'Task created successfully', task);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List paginated, filtered, and sorted tasks inside a project
   */
  getProjectTasks = async (req, res, next) => {
    try {
      const projectId = req.params.projectId;
      const queryFilters = req.query;

      const result = await taskService.getTasksForProject(projectId, queryFilters);
      return sendSuccess(res, 200, 'Tasks retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get task details by ID
   */
  getTaskById = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      const task = await taskService.getTaskDetails(taskId);
      return sendSuccess(res, 200, 'Task retrieved successfully', task);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update task details
   */
  updateTask = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      const updateData = req.body;
      const actorId = req.user._id;

      const task = await taskService.updateTask(taskId, updateData, actorId);
      return sendSuccess(res, 200, 'Task updated successfully', task);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete task
   */
  deleteTask = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      await taskService.deleteTask(taskId);
      return sendSuccess(res, 200, 'Task deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Assign task to a member
   */
  assignTask = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      const { assigneeId } = req.body;
      const actorId = req.user._id;

      const task = await taskService.assignTask(taskId, assigneeId, actorId);
      return sendSuccess(res, 200, 'Task assigned successfully', task);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update task status column
   */
  updateStatus = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      const { status } = req.body;
      const actorId = req.user._id;

      const task = await taskService.updateTaskStatus(taskId, status, actorId);
      return sendSuccess(res, 200, 'Task status updated successfully', task);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update task priority level
   */
  updatePriority = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      const { priority } = req.body;
      const actorId = req.user._id;

      const task = await taskService.updateTaskPriority(taskId, priority, actorId);
      return sendSuccess(res, 200, 'Task priority updated successfully', task);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Move task column status and order position
   */
  moveTask = async (req, res, next) => {
    try {
      const taskId = req.params.id;
      const { status, position } = req.body;
      const actorId = req.user._id;

      const task = await taskService.moveTask(taskId, status, position, actorId);
      return sendSuccess(res, 200, 'Task reordered successfully', task);
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new TaskController();
