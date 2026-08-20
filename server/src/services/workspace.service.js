const workspaceRepository = require('../repositories/workspace.repository');
const userRepository = require('../repositories/user.repository');
const activityService = require('./activity.service');
const { ConflictError, NotFoundError, ForbiddenError } = require('../utils/errors');

class WorkspaceService {
  /**
   * Create a new workspace
   */
  async createWorkspace(name, description, ownerId) {
    const workspaceData = {
      name,
      description,
      owner: ownerId,
      members: [
        {
          user: ownerId,
          role: 'OWNER',
        },
      ],
    };

    return workspaceRepository.create(workspaceData);
  }

  /**
   * Get all workspaces associated with a user
   */
  async getWorkspacesForUser(userId) {
    return workspaceRepository.findAllByUserId(userId);
  }

  /**
   * Get workspace detailed view (with members populated)
   */
  async getWorkspaceDetails(workspaceId) {
    const workspace = await workspaceRepository.findByIdWithMembers(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }
    return workspace;
  }

  /**
   * Update workspace metadata (name/description)
   */
  async updateWorkspace(workspaceId, updateData) {
    const workspace = await workspaceRepository.updateById(workspaceId, updateData);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }
    return workspace;
  }

  /**
   * Delete workspace
   */
  async deleteWorkspace(workspaceId) {
    const workspace = await workspaceRepository.deleteById(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }
    return workspace;
  }

  /**
   * Add a new member to a workspace
   */
  async addMember(workspaceId, email, role, actorId) {
    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    // Find the user to add
    const userToAdd = await userRepository.findByEmail(email);
    if (!userToAdd) {
      throw new NotFoundError('User with this email not found', 'USER_NOT_FOUND');
    }

    // Check if user is already a member
    const isMember = workspace.members.some(
      (m) => m.user.toString() === userToAdd._id.toString()
    );
    if (isMember) {
      throw new ConflictError('User is already a member of this workspace', 'ALREADY_MEMBER');
    }

    // Get actor's role
    const actor = workspace.members.find((m) => m.user.toString() === actorId.toString());
    const actorRole = actor ? actor.role : null;

    // RBAC: Only OWNER can add ADMINs
    if (role === 'ADMIN' && actorRole !== 'OWNER') {
      throw new ForbiddenError('Only the workspace owner can add admins', 'FORBIDDEN_WORKSPACE_OPERATION');
    }

    // Push new member
    workspace.members.push({
      user: userToAdd._id,
      role,
    });

    await workspace.save();

    // Log workspace member addition event
    await activityService.logActivity({
      workspaceId,
      userId: actorId,
      type: 'MEMBER_ADDED',
      metadata: {
        addedUserId: userToAdd._id,
        addedUserEmail: userToAdd.email,
        addedUserName: userToAdd.name,
        role,
      },
    });

    return workspaceRepository.findByIdWithMembers(workspaceId);
  }

  /**
   * Update a member's role in a workspace
   */
  async updateMemberRole(workspaceId, targetUserId, newRole, actorId) {
    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    const targetMember = workspace.members.find(
      (m) => m.user.toString() === targetUserId.toString()
    );
    if (!targetMember) {
      throw new NotFoundError('Member not found in workspace', 'MEMBER_NOT_FOUND');
    }

    // Cannot modify OWNER role
    if (targetMember.role === 'OWNER') {
      throw new ForbiddenError('Cannot change the role of the workspace owner', 'FORBIDDEN_WORKSPACE_OPERATION');
    }

    // Find actor's role
    const actor = workspace.members.find((m) => m.user.toString() === actorId.toString());
    const actorRole = actor ? actor.role : null;

    // ADMINs cannot modify other ADMINs or OWNERs, and cannot promote to ADMIN
    if (actorRole === 'ADMIN') {
      if (targetMember.role === 'ADMIN') {
        throw new ForbiddenError('Admins cannot change other admins roles', 'FORBIDDEN_WORKSPACE_OPERATION');
      }
      if (newRole === 'ADMIN') {
        throw new ForbiddenError('Admins cannot promote members to admin role', 'FORBIDDEN_WORKSPACE_OPERATION');
      }
    }

    // Apply role change
    targetMember.role = newRole;
    await workspace.save();

    return workspaceRepository.findByIdWithMembers(workspaceId);
  }

  /**
   * Remove a member from a workspace
   */
  async removeMember(workspaceId, targetUserId, actorId) {
    const workspace = await workspaceRepository.findById(workspaceId);
    if (!workspace) {
      throw new NotFoundError('Workspace not found', 'WORKSPACE_NOT_FOUND');
    }

    const targetIndex = workspace.members.findIndex(
      (m) => m.user.toString() === targetUserId.toString()
    );
    if (targetIndex === -1) {
      throw new NotFoundError('Member not found in workspace', 'MEMBER_NOT_FOUND');
    }

    const targetMember = workspace.members[targetIndex];

    // Cannot remove OWNER from workspace
    if (targetMember.role === 'OWNER') {
      throw new ForbiddenError('Cannot remove the workspace owner', 'FORBIDDEN_WORKSPACE_OPERATION');
    }

    const isSelfRemoval = actorId.toString() === targetUserId.toString();

    if (!isSelfRemoval) {
      // Find actor's role
      const actor = workspace.members.find((m) => m.user.toString() === actorId.toString());
      const actorRole = actor ? actor.role : null;

      // Only OWNER and ADMIN can remove others
      if (actorRole !== 'OWNER' && actorRole !== 'ADMIN') {
        throw new ForbiddenError('You do not have permission to remove members', 'FORBIDDEN_WORKSPACE_OPERATION');
      }

      // ADMIN cannot remove other ADMINs
      if (actorRole === 'ADMIN' && targetMember.role === 'ADMIN') {
        throw new ForbiddenError('Admins cannot remove other admins', 'FORBIDDEN_WORKSPACE_OPERATION');
      }
    }

    // Execute removal
    workspace.members.splice(targetIndex, 1);
    await workspace.save();

    return workspaceRepository.findByIdWithMembers(workspaceId);
  }
}

module.exports = new WorkspaceService();
