const projectRepository = require('../repositories/project.repository');
const workspaceRepository = require('../repositories/workspace.repository');
const activityService = require('./activity.service');
const { ConflictError, NotFoundError } = require('../utils/errors');

class ProjectService {
  /**
   * Create a new project inside a workspace
   */
  async createProject(workspaceId, projectData, creatorId) {
    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    // Verify key uniqueness within workspace scope
    const existingProject = await projectRepository.findByKey(workspaceId, projectData.key);
    if (existingProject) {
      throw new ConflictError('Project key already exists in this workspace', 'DUPLICATE_PROJECT_KEY');
    }

    // Validate that all project members belong to the workspace
    const workspaceMemberIds = workspace.members.map((m) => m.user.toString());
    const invalidMembers = projectData.members.filter(
      (memberId) => !workspaceMemberIds.includes(memberId)
    );

    if (invalidMembers.length > 0) {
      throw new ConflictError(
        'Some project members are not members of the workspace',
        'INVALID_PROJECT_MEMBERS'
      );
    }

    // Force creator into project members list
    const creatorStr = creatorId.toString();
    if (!projectData.members.includes(creatorStr)) {
      projectData.members.push(creatorStr);
    }

    const completeProjectData = {
      ...projectData,
      workspace: workspaceId,
      createdBy: creatorId,
    };

    const project = await projectRepository.create(completeProjectData);

    // Log project creation event
    await activityService.logActivity({
      workspaceId,
      projectId: project._id,
      userId: creatorId,
      type: 'PROJECT_CREATED',
      metadata: {
        projectName: project.name,
        projectKey: project.key,
      },
    });

    return project;
  }

  /**
   * List all projects in a workspace
   */
  async getProjectsInWorkspace(workspaceId) {
    return projectRepository.findAllByWorkspaceId(workspaceId);
  }

  /**
   * Get single project details (with members populated)
   */
  async getProjectDetails(projectId) {
    const project = await projectRepository.findByIdWithDetails(projectId);
    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }
    return project;
  }

  /**
   * Update project details
   */
  async updateProject(projectId, updateData) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }

    // If updating project members list, assert they are workspace members
    if (updateData.members) {
      const workspace = await workspaceRepository.findById(project.workspace);
      const workspaceMemberIds = workspace.members.map((m) => m.user.toString());
      const invalidMembers = updateData.members.filter(
        (memberId) => !workspaceMemberIds.includes(memberId)
      );

      if (invalidMembers.length > 0) {
        throw new ConflictError(
          'Some project members are not members of the workspace',
          'INVALID_PROJECT_MEMBERS'
        );
      }
    }

    return projectRepository.updateById(projectId, updateData);
  }

  /**
   * Delete a project
   */
  async deleteProject(projectId) {
    const project = await projectRepository.deleteById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }
    return project;
  }

  /**
   * Fetch online presence status for all project members
   */
  async getProjectPresence(projectId) {
    const project = await projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');
    }

    const { redisClient } = require('../config/redis');
    const isRedisActive = redisClient && redisClient.isOpen;

    const presenceList = [];
    for (const memberId of project.members) {
      let status = 'offline';
      if (isRedisActive) {
        const presenceVal = await redisClient.get(`presence:user:${memberId}`);
        if (presenceVal === 'online') {
          status = 'online';
        }
      }
      presenceList.push({
        userId: memberId.toString(),
        status,
      });
    }

    return presenceList;
  }
}

module.exports = new ProjectService();
