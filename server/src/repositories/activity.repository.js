const Activity = require('../models/Activity');

class ActivityRepository {
  /**
   * Log a new activity record
   */
  async create(activityData) {
    const activity = new Activity(activityData);
    return activity.save();
  }

  /**
   * Retrieve all activities logged for a project, sorted by latest
   */
  async findByProjectId(projectId) {
    return Activity.find({ project: projectId })
      .populate('user', 'name email avatar')
      .populate('task', 'taskNumber title')
      .sort({ createdAt: -1 });
  }

  /**
   * Retrieve all activities logged for a specific task, sorted by latest
   */
  async findByTaskId(taskId) {
    return Activity.find({ task: taskId })
      .populate('user', 'name email avatar')
      .sort({ createdAt: -1 });
  }
}

module.exports = new ActivityRepository();
