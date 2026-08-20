const activityRepository = require('../repositories/activity.repository');

class ActivityService {
  /**
   * Log an activity event asynchronously without blocking primary operations
   */
  async logActivity({ workspaceId, projectId, taskId, userId, type, metadata }) {
    try {
      await activityRepository.create({
        workspace: workspaceId,
        project: projectId,
        task: taskId || undefined,
        user: userId,
        type,
        metadata: metadata || {},
      });
    } catch (error) {
      console.error(`[Activity Log Error] Failed to log event [${type}]: ${error.message}`);
    }
  }

  /**
   * Get all activity events for a project
   */
  async getProjectActivities(projectId) {
    return activityRepository.findByProjectId(projectId);
  }

  /**
   * Get all activity events for a specific task
   */
  async getTaskActivities(taskId) {
    return activityRepository.findByTaskId(taskId);
  }
}

module.exports = new ActivityService();
