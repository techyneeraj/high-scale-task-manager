const RefreshToken = require('../models/RefreshToken');

class RefreshTokenRepository {
  /**
   * Create a refresh token
   * @param {Object} tokenData - Token record details
   * @returns {Promise<Object>}
   */
  async create(tokenData) {
    const refreshToken = new RefreshToken(tokenData);
    return refreshToken.save();
  }

  /**
   * Find a refresh token by string
   * @param {string} token - Refresh token value
   * @returns {Promise<Object|null>}
   */
  async findByToken(token) {
    return RefreshToken.findOne({ token });
  }

  /**
   * Delete a refresh token by value
   * @param {string} token - Refresh token value
   * @returns {Promise<Object|null>}
   */
  async deleteByToken(token) {
    return RefreshToken.findOneAndDelete({ token });
  }

  /**
   * Delete all refresh tokens for a user (useful for force logout everywhere)
   * @param {string} userId - User ID
   * @returns {Promise<Object>}
   */
  async deleteByUserId(userId) {
    return RefreshToken.deleteMany({ user: userId });
  }
}

module.exports = new RefreshTokenRepository();
