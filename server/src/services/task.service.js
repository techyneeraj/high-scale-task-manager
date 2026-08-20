const taskRepository = require('../repositories/task.repository');
const projectRepository = require('../repositories/project.repository');
const activityService = require('./activity.service');
const notificationService = require('./notification.service');
const socketHelper = require('../config/socket');
const cacheHelper = require('../utils/cache');
const { ConflictError, NotFoundError } = require('../utils/errors');

class TaskService {
  /**
   * Create a new task or subtask
   */
  async createTask(projectId, taskData, reporterId) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }

    // Verify assignee belongs to project members list
    if (taskData.assignee) {
      const isMember = project.members.some(
        (mId) => mId.toString() === taskData.assignee.toString()
      );
      if (!isMember) {
        throw new ConflictError('Assignee must be a project member', 'INVALID_ASSIGNEE');
      }
    }

    // If subtask, perform validation on parent task
    if (taskData.parentTask) {
      const parent = await taskRepository.findById(taskData.parentTask);
      if (!parent) {
        throw new NotFoundError('Parent task not found', 'PARENT_TASK_NOT_FOUND');
      }
      if (parent.project.toString() !== projectId.toString()) {
        throw new ConflictError('Parent task must belong to the same project', 'INVALID_PARENT_TASK');
      }
      if (parent.parentTask) {
        throw new ConflictError('Cannot create a subtask under another subtask', 'INVALID_PARENT_TASK');
      }
    }

    // Increment taskNumber inside this project scope
    const maxTaskNumber = await taskRepository.findMaxTaskNumber(projectId);
    const taskNumber = maxTaskNumber + 1;

    // Calculate column-bottom sort position
    const maxPosition = await taskRepository.findMaxPositionInStatus(projectId, taskData.status || 'TODO');
    const position = maxPosition + 1000;

    const completeTaskData = {
      ...taskData,
      project: projectId,
      workspace: project.workspace,
      taskNumber,
      position,
      reporter: reporterId,
    };

    const task = await taskRepository.create(completeTaskData);

    // Log TASK_CREATED activity
    await activityService.logActivity({
      workspaceId: project.workspace,
      projectId,
      taskId: task._id,
      userId: reporterId,
      type: 'TASK_CREATED',
      metadata: {
        taskNumber: task.taskNumber,
        title: task.title,
      },
    });

    // Send assignment notification if task has an assignee during creation
    if (task.assignee) {
      await notificationService.createNotification({
        recipientId: task.assignee,
        senderId: reporterId,
        type: 'TASK_ASSIGNED',
        workspaceId: project.workspace,
        projectId,
        taskId: task._id,
        metadata: {
          taskNumber: task.taskNumber,
          taskTitle: task.title,
        },
      });
    }

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(projectId);

    // Emit live Socket.IO update to the project channel
    socketHelper.emitToProject(projectId, 'task:created', task);

    return task;
  }

  /**
   * List paginated, searched, and sorted tasks
   */
  async getTasksForProject(projectId, queryFilters) {
    const cacheKey = `cache:project:${projectId}:tasks:${JSON.stringify(queryFilters)}`;
    const cachedData = await cacheHelper.getCache(cacheKey);
    if (cachedData) {
      return cachedData;
    }

    const filter = {};

    // Apply query filters
    if (queryFilters.status) {
      filter.status = queryFilters.status;
    }
    if (queryFilters.priority) {
      filter.priority = queryFilters.priority;
    }
    if (queryFilters.assignee) {
      filter.assignee = queryFilters.assignee;
    }
    if (queryFilters.labels) {
      filter.labels = { $in: queryFilters.labels.split(',').map((l) => l.trim()) };
    }
    if (queryFilters.search) {
      filter.$or = [
        { title: { $regex: queryFilters.search, $options: 'i' } },
        { description: { $regex: queryFilters.search, $options: 'i' } },
      ];
    }

    const options = {
      page: queryFilters.page,
      limit: queryFilters.limit,
      sortBy: queryFilters.sortBy,
      order: queryFilters.order,
    };

    const result = await taskRepository.findPaginatedTasks(projectId, filter, options);

    // Save listings in Redis Cache (5 minutes TTL)
    await cacheHelper.setCache(cacheKey, result, 300);

    return result;
  }

  /**
   * Get populated task details
   */
  async getTaskDetails(taskId) {
    const task = await taskRepository.findByIdWithDetails(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }
    return task;
  }

  /**
   * Update task fields
   */
  async updateTask(taskId, updateData, actorId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    // Verify assignee belongs to project members list
    if (updateData.assignee) {
      const project = await projectRepository.findById(task.project);
      const isMember = project.members.some(
        (mId) => mId.toString() === updateData.assignee.toString()
      );
      if (!isMember) {
        throw new ConflictError('Assignee must be a project member', 'INVALID_ASSIGNEE');
      }
    }

    // If status is changed but position is not explicitly supplied
    if (updateData.status && updateData.status !== task.status && updateData.position === undefined) {
      const maxPosition = await taskRepository.findMaxPositionInStatus(task.project, updateData.status);
      updateData.position = maxPosition + 1000;
    }

    const updatedTask = await taskRepository.updateById(taskId, updateData);

    // Determine activity type to log
    let activityType = 'TASK_UPDATED';
    const metadata = { taskNumber: task.taskNumber, title: task.title };

    if (updateData.status && updateData.status !== task.status) {
      activityType = 'STATUS_CHANGED';
      metadata.oldStatus = task.status;
      metadata.newStatus = updateData.status;

      // Trigger STATUS_CHANGED notification to assignee
      if (task.assignee) {
        await notificationService.createNotification({
          recipientId: task.assignee,
          senderId: actorId,
          type: 'STATUS_CHANGED',
          workspaceId: task.workspace,
          projectId: task.project,
          taskId: task._id,
          metadata: {
            taskNumber: task.taskNumber,
            taskTitle: task.title,
            oldStatus: task.status,
            newStatus: updateData.status,
          },
        });
      }
    } else if (updateData.assignee && updateData.assignee.toString() !== (task.assignee ? task.assignee.toString() : '')) {
      activityType = 'TASK_ASSIGNED';
      metadata.oldAssignee = task.assignee;
      metadata.newAssignee = updateData.assignee;

      // Trigger TASK_ASSIGNED notification to new assignee
      await notificationService.createNotification({
        recipientId: updateData.assignee,
        senderId: actorId,
        type: 'TASK_ASSIGNED',
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        metadata: {
          taskNumber: task.taskNumber,
          taskTitle: task.title,
        },
      });
    } else if (updateData.priority && updateData.priority !== task.priority) {
      activityType = 'PRIORITY_CHANGED';
      metadata.oldPriority = task.priority;
      metadata.newPriority = updateData.priority;
    }

    await activityService.logActivity({
      workspaceId: task.workspace,
      projectId: task.project,
      taskId: task._id,
      userId: actorId,
      type: activityType,
      metadata,
    });

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(task.project);

    // Emit live Socket.IO update to the project channel
    socketHelper.emitToProject(task.project, 'task:updated', updatedTask);

    return updatedTask;
  }

  /**
   * Delete task and cascade delete its subtasks
   */
  async deleteTask(taskId) {
    const task = await taskRepository.deleteById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    // Clean up notifications for this parent task
    await notificationService.deleteTaskNotifications(taskId);

    // Clean up notifications for subtasks as well
    const TaskModel = require('../models/Task');
    const subtasks = await TaskModel.find({ parentTask: taskId });
    for (const sub of subtasks) {
      await notificationService.deleteTaskNotifications(sub._id);
    }

    // Delete subtasks belonging to this parent task
    await taskRepository.deleteSubtasks(taskId);

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(task.project);

    // Emit live Socket.IO delete to the project channel
    socketHelper.emitToProject(task.project, 'task:deleted', { taskId });

    return task;
  }

  /**
   * Assign task to a user
   */
  async assignTask(taskId, assigneeId, actorId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    if (assigneeId) {
      const project = await projectRepository.findById(task.project);
      const isMember = project.members.some(
        (mId) => mId.toString() === assigneeId.toString()
      );
      if (!isMember) {
        throw new ConflictError('Assignee must be a project member', 'INVALID_ASSIGNEE');
      }
    }

    const oldAssignee = task.assignee;
    const updatedTask = await taskRepository.updateById(taskId, { assignee: assigneeId || null });

    await activityService.logActivity({
      workspaceId: task.workspace,
      projectId: task.project,
      taskId: task._id,
      userId: actorId,
      type: 'TASK_ASSIGNED',
      metadata: {
        taskNumber: task.taskNumber,
        title: task.title,
        oldAssignee,
        newAssignee: assigneeId || null,
      },
    });

    // Send notification if assignee changed and new assignee is present
    if (assigneeId && (!oldAssignee || oldAssignee.toString() !== assigneeId.toString())) {
      await notificationService.createNotification({
        recipientId: assigneeId,
        senderId: actorId,
        type: 'TASK_ASSIGNED',
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        metadata: {
          taskNumber: task.taskNumber,
          taskTitle: task.title,
        },
      });
    }

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(task.project);

    // Emit live Socket.IO update to the project channel
    socketHelper.emitToProject(task.project, 'task:updated', updatedTask);

    return updatedTask;
  }

  /**
   * Update task status
   */
  async updateTaskStatus(taskId, status, actorId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    const maxPosition = await taskRepository.findMaxPositionInStatus(task.project, status);
    const position = maxPosition + 1000;

    const oldStatus = task.status;
    const updatedTask = await taskRepository.updateById(taskId, { status, position });

    await activityService.logActivity({
      workspaceId: task.workspace,
      projectId: task.project,
      taskId: task._id,
      userId: actorId,
      type: 'STATUS_CHANGED',
      metadata: {
        taskNumber: task.taskNumber,
        title: task.title,
        oldStatus,
        newStatus: status,
      },
    });

    // Send status change notification to assignee
    if (task.assignee) {
      await notificationService.createNotification({
        recipientId: task.assignee,
        senderId: actorId,
        type: 'STATUS_CHANGED',
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        metadata: {
          taskNumber: task.taskNumber,
          taskTitle: task.title,
          oldStatus,
          newStatus: status,
        },
      });
    }

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(task.project);

    // Emit live Socket.IO update to the project channel
    socketHelper.emitToProject(task.project, 'task:updated', updatedTask);

    return updatedTask;
  }

  /**
   * Update task priority
   */
  async updateTaskPriority(taskId, priority, actorId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    const oldPriority = task.priority;
    const updatedTask = await taskRepository.updateById(taskId, { priority });

    await activityService.logActivity({
      workspaceId: task.workspace,
      projectId: task.project,
      taskId: task._id,
      userId: actorId,
      type: 'PRIORITY_CHANGED',
      metadata: {
        taskNumber: task.taskNumber,
        title: task.title,
        oldPriority,
        newPriority: priority,
      },
    });

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(task.project);

    // Emit live Socket.IO update to the project channel
    socketHelper.emitToProject(task.project, 'task:updated', updatedTask);

    return updatedTask;
  }

  /**
   * Reorder task status and position on board
   */
  async moveTask(taskId, status, position, actorId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    const oldStatus = task.status;
    const updatedTask = await taskRepository.updateById(taskId, { status, position });

    if (oldStatus !== status) {
      await activityService.logActivity({
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        userId: actorId,
        type: 'STATUS_CHANGED',
        metadata: {
          taskNumber: task.taskNumber,
          title: task.title,
          oldStatus,
          newStatus: status,
          position,
        },
      });

      // Send status change notification to assignee
      if (task.assignee) {
        await notificationService.createNotification({
          recipientId: task.assignee,
          senderId: actorId,
          type: 'STATUS_CHANGED',
          workspaceId: task.workspace,
          projectId: task.project,
          taskId: task._id,
          metadata: {
            taskNumber: task.taskNumber,
            taskTitle: task.title,
            oldStatus,
            newStatus: status,
          },
        });
      }
    } else {
      await activityService.logActivity({
        workspaceId: task.workspace,
        projectId: task.project,
        taskId: task._id,
        userId: actorId,
        type: 'TASK_UPDATED',
        metadata: {
          taskNumber: task.taskNumber,
          title: task.title,
          moved: true,
          position,
        },
      });
    }

    // Invalidate project tasks cache
    await cacheHelper.invalidateProjectCache(task.project);

    // Emit live Socket.IO update to the project channel
    socketHelper.emitToProject(task.project, 'task:updated', updatedTask);

    return updatedTask;
  }
}

module.exports = new TaskService();
