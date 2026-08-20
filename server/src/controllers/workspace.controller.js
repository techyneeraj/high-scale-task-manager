const workspaceService = require('../services/workspace.service');
const { sendSuccess } = require('../utils/response');

class WorkspaceController {
  /**
   * Create workspace
   */
  createWorkspace = async (req, res, next) => {
    try {
      const { name, description } = req.body;
      const ownerId = req.user._id;

      const workspace = await workspaceService.createWorkspace(name, description, ownerId);
      return sendSuccess(res, 201, 'Workspace created successfully', workspace);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get all workspaces the authenticated user belongs to
   */
  getUserWorkspaces = async (req, res, next) => {
    try {
      const userId = req.user._id;
      const workspaces = await workspaceService.getWorkspacesForUser(userId);
      return sendSuccess(res, 200, 'Workspaces retrieved successfully', workspaces);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get single workspace detailed view
   */
  getWorkspaceById = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      const workspace = await workspaceService.getWorkspaceDetails(workspaceId);
      return sendSuccess(res, 200, 'Workspace retrieved successfully', workspace);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update workspace details
   */
  updateWorkspace = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      const { name, description } = req.body;

      const workspace = await workspaceService.updateWorkspace(workspaceId, { name, description });
      return sendSuccess(res, 200, 'Workspace updated successfully', workspace);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Delete workspace
   */
  deleteWorkspace = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      await workspaceService.deleteWorkspace(workspaceId);
      return sendSuccess(res, 200, 'Workspace deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Add member to a workspace
   */
  addWorkspaceMember = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      const { email, role } = req.body;
      const actorId = req.user._id;

      const workspace = await workspaceService.addMember(workspaceId, email, role, actorId);
      return sendSuccess(res, 200, 'Member added to workspace successfully', workspace);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get list of workspace members
   */
  getWorkspaceMembers = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      const workspace = await workspaceService.getWorkspaceDetails(workspaceId);
      return sendSuccess(res, 200, 'Workspace members retrieved successfully', workspace.members);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Update workspace member role
   */
  updateWorkspaceMemberRole = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      const targetUserId = req.params.userId;
      const { role } = req.body;
      const actorId = req.user._id;

      const workspace = await workspaceService.updateMemberRole(workspaceId, targetUserId, role, actorId);
      return sendSuccess(res, 200, 'Member role updated successfully', workspace);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Remove member from a workspace (or leave workspace)
   */
  removeWorkspaceMember = async (req, res, next) => {
    try {
      const workspaceId = req.params.id;
      const targetUserId = req.params.userId;
      const actorId = req.user._id;

      const workspace = await workspaceService.removeMember(workspaceId, targetUserId, actorId);
      return sendSuccess(res, 200, 'Member removed from workspace successfully', workspace);
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new WorkspaceController();
