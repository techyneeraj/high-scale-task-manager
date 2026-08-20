const activityService = require('../services/activity.service');
const { sendSuccess } = require('../utils/response');

class ActivityController {
  /**
   * Get activity logs for a project
   */
  getProjectActivities = async (req, res, next) => {
    try {
      const projectId = req.params.projectId;
      const activities = await activityService.getProjectActivities(projectId);
      return sendSuccess(res, 200, 'Project activities retrieved successfully', activities);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get activity logs for a specific task
   */
  getTaskActivities = async (req, res, next) => {
    try {
      const taskId = req.params.taskId;
      const activities = await activityService.getTaskActivities(taskId);
      return sendSuccess(res, 200, 'Task activities retrieved successfully', activities);
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new ActivityController();
