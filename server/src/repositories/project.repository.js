const Project = require('../models/Project');

class ProjectRepository {
  /**
   * Create a new project
   */
  async create(projectData) {
    const project = new Project(projectData);
    return project.save();
  }

  /**
   * Find project by id
   */
  async findById(id) {
    return Project.findById(id);
  }

  /**
   * Find project by id and populate fields
   */
  async findByIdWithDetails(id) {
    return Project.findById(id)
      .populate('members', 'name email avatar')
      .populate('createdBy', 'name email avatar');
  }

  /**
   * Find all projects in a workspace
   */
  async findAllByWorkspaceId(workspaceId) {
    return Project.find({ workspace: workspaceId }).populate('members', 'name email avatar');
  }

  /**
   * Find project by workspace ID and key
   */
  async findByKey(workspaceId, key) {
    return Project.findOne({ workspace: workspaceId, key: key.toUpperCase() });
  }

  /**
   * Update project by id
   */
  async updateById(id, updateData) {
    return Project.findByIdAndUpdate(id, updateData, { new: true }).populate('members', 'name email avatar');
  }

  /**
   * Delete a project by id
   */
  async deleteById(id) {
    return Project.findByIdAndDelete(id);
  }
}

module.exports = new ProjectRepository();
