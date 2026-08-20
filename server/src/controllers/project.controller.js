const projectService = require('../services/project.service');
const { sendSuccess } = require('../utils/response');

class ProjectController {
  /**
   * Create a new project inside a workspace
   */
  createProject = async (req, res, next) => {
    try {
      const workspaceId = req.params.workspaceId;
      const creatorId = req.user._id;
      const projectData = req.body;

      const project = await projectService.createProject(workspaceId, projectData, creatorId);
      return sendSuccess(res, 201, 'Project created successfully', project);
    } catch (error) {
      next(error);
    }
  };

  /**
   * List all projects belonging to a workspace
   */
  getWorkspaceProjects = async (req, res, next) => {
    try {
      const workspaceId = req.params.workspaceId;
      const projects = await projectService.getProjectsInWorkspace(workspaceId);
      return sendSuccess(res, 200, 'Projects retrieved successfully', projects);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get project details by project id
   */
  getProjectById = async (req, res, next) => {
    try {
      const projectId = req.params.id;
      const project = await projectService.getProjectDetails(projectId);
      return sendSuccess(res, 200, 'Project retrieved successfully', project);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update project details
   */
  updateProject = async (req, res, next) => {
    try {
      const projectId = req.params.id;
      const updateData = req.body;

      const project = await projectService.updateProject(projectId, updateData);
      return sendSuccess(res, 200, 'Project updated successfully', project);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete project
   */
  deleteProject = async (req, res, next) => {
    try {
      const projectId = req.params.id;
      await projectService.deleteProject(projectId);
      return sendSuccess(res, 200, 'Project deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Fetch online presence of project members
   */
  getProjectPresence = async (req, res, next) => {
    try {
      const projectId = req.params.id;
      const presence = await projectService.getProjectPresence(projectId);
      return sendSuccess(res, 200, 'Project members presence retrieved successfully', presence);
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new ProjectController();
