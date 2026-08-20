const workspaceRepository = require('../repositories/workspace.repository');
const projectRepository = require('../repositories/project.repository');
const taskRepository = require('../repositories/task.repository');
const commentRepository = require('../repositories/comment.repository');
const { ForbiddenError, NotFoundError, BadRequestError } = require('../utils/errors');

/**
 * Reusable RBAC middleware for validating workspace membership and roles
 * @param {Array<string>} allowedRoles - List of roles permitted to access the route
 */
const requireWorkspaceRole = (allowedRoles) => async (req, res, next) => {
  try {
    const workspaceId = req.params.workspaceId || req.params.id;
    if (!workspaceId) {
      throw new BadRequestError('Workspace ID parameter is missing', 'MISSING_WORKSPACE_ID');
    }

    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    // Check if the authenticated user is a member of the workspace
    const member = workspace.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member) {
      throw new ForbiddenError('You are not a member of this workspace', 'FORBIDDEN_WORKSPACE_ACCESS');
    }

    // Verify if member has the required role
    if (!allowedRoles.includes(member.role)) {
      throw new ForbiddenError(
        'You do not have permission to perform this action',
        'FORBIDDEN_WORKSPACE_OPERATION'
      );
    }

    // Attach workspace and role context for downstream logic
    req.workspace = workspace;
    req.workspaceMemberRole = member.role;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Reusable RBAC middleware for validating project-level permissions (checks workspace membership & role)
 * @param {Array<string>} allowedRoles - List of roles permitted to access the route
 */
const requireProjectPermission = (allowedRoles) => async (req, res, next) => {
  try {
    const projectId = req.params.projectId || req.params.id;
    if (!projectId) {
      throw new BadRequestError('Project ID parameter is missing', 'MISSING_PROJECT_ID');
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }

    // Load the associated workspace
    const workspace = await workspaceRepository.findById(project.workspace);
    if (!workspace) {
      throw new NotFoundError('Associated workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    // Check membership and role in the workspace
    const member = workspace.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member) {
      throw new ForbiddenError('You are not a member of this workspace', 'FORBIDDEN_WORKSPACE_ACCESS');
    }

    if (!allowedRoles.includes(member.role)) {
      throw new ForbiddenError(
        'You do not have permission to perform this action',
        'FORBIDDEN_WORKSPACE_OPERATION'
      );
    }

    // Attach project, workspace and role context for downstream logic
    req.project = project;
    req.workspace = workspace;
    req.workspaceMemberRole = member.role;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Reusable RBAC middleware for validating task-level permissions (checks workspace membership & role)
 * @param {Array<string>} allowedRoles - List of roles permitted to access the route
 */
const requireTaskPermission = (allowedRoles) => async (req, res, next) => {
  try {
    const taskId = req.params.taskId || req.params.id;
    if (!taskId) {
      throw new BadRequestError('Task ID parameter is missing', 'MISSING_TASK_ID');
    }

    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    // Load the associated workspace
    const workspace = await workspaceRepository.findById(task.workspace);
    if (!workspace) {
      throw new NotFoundError('Associated workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    // Check membership and role in the workspace
    const member = workspace.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member) {
      throw new ForbiddenError('You are not a member of this workspace', 'FORBIDDEN_WORKSPACE_ACCESS');
    }

    if (!allowedRoles.includes(member.role)) {
      throw new ForbiddenError(
        'You do not have permission to perform this action',
        'FORBIDDEN_WORKSPACE_OPERATION'
      );
    }

    // Attach task, workspace and role context for downstream logic
    req.task = task;
    req.workspace = workspace;
    req.workspaceMemberRole = member.role;

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Reusable RBAC middleware for checking comment ownership & workspace moderation privileges
 * @param {string} action - Action type: 'edit' or 'delete'
 */
const requireCommentPermission = (action) => async (req, res, next) => {
  try {
    const commentId = req.params.id;
    if (!commentId) {
      throw new BadRequestError('Comment ID parameter is missing', 'MISSING_COMMENT_ID');
    }

    const comment = await commentRepository.findById(commentId);
    if (!comment) {
      throw new NotFoundError('Comment not found', 'COMMENT_NOT_FOUND');
    }

    const task = await taskRepository.findById(comment.task);
    if (!task) {
      throw new NotFoundError('Task associated with the comment not found', 'TASK_NOT_FOUND');
    }

    const workspace = await workspaceRepository.findById(task.workspace);
    if (!workspace) {
      throw new NotFoundError('Associated workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    const member = workspace.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!member) {
      throw new ForbiddenError('You are not a member of this workspace', 'FORBIDDEN_WORKSPACE_ACCESS');
    }

    const isCreator = comment.user.toString() === req.user._id.toString();

    if (action === 'edit') {
      // Only the author can edit a comment
      if (!isCreator) {
        throw new ForbiddenError('Only the author is permitted to edit this comment', 'FORBIDDEN_COMMENT_OPERATION');
      }
    } else if (action === 'delete') {
      // Creator OR Owner OR Admin can delete a comment
      const isModerator = ['OWNER', 'ADMIN'].includes(member.role);
      if (!isCreator && !isModerator) {
        throw new ForbiddenError('You do not have permission to delete this comment', 'FORBIDDEN_COMMENT_OPERATION');
      }
    }

    // Attach context
    req.comment = comment;
    req.task = task;
    req.workspace = workspace;
    req.workspaceMemberRole = member.role;

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  requireWorkspaceRole,
  requireProjectPermission,
  requireTaskPermission,
  requireCommentPermission,
};
