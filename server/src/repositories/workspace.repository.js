const Workspace = require('../models/Workspace');

class WorkspaceRepository {
  /**
   * Create a workspace
   * @param {Object} workspaceData - Workspace details
   * @returns {Promise<Object>}
   */
  async create(workspaceData) {
    const workspace = new Workspace(workspaceData);
    return workspace.save();
  }

  /**
   * Find workspace by id
   * @param {string} id - Workspace ID
   * @returns {Promise<Object|null>}
   */
  async findById(id) {
    return Workspace.findById(id);
  }

  /**
   * Find workspace by id and populate user details in the members list
   * @param {string} id - Workspace ID
   * @returns {Promise<Object|null>}
   */
  async findByIdWithMembers(id) {
    return Workspace.findById(id).populate('members.user', 'name email avatar');
  }

  /**
   * Find all workspaces that a user belongs to
   * @param {string} userId - User ID
   * @returns {Promise<Array>} List of workspaces
   */
  async findAllByUserId(userId) {
    return Workspace.find({ 'members.user': userId }).populate('members.user', 'name email avatar');
  }

  /**
   * Update workspace details by id
   * @param {string} id - Workspace ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<Object|null>}
   */
  async updateById(id, updateData) {
    return Workspace.findByIdAndUpdate(id, updateData, { new: true });
  }

  /**
   * Delete a workspace by id
   * @param {string} id - Workspace ID
   * @returns {Promise<Object|null>}
   */
  async deleteById(id) {
    return Workspace.findByIdAndDelete(id);
  }
}

module.exports = new WorkspaceRepository();
