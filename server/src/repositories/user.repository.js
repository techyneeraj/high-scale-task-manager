const User = require('../models/User');

class UserRepository {
  /**
   * Create a new user
   * @param {Object} userData - User creation data
   * @returns {Promise<Object>} Created user
   */
  async create(userData) {
    const user = new User(userData);
    return user.save();
  }

  /**
   * Find a user by email
   * @param {string} email - User email address
   * @returns {Promise<Object|null>}
   */
  async findByEmail(email) {
    return User.findOne({ email: email.toLowerCase() });
  }

  /**
   * Find a user by email and include password hash
   * @param {string} email - User email address
   * @returns {Promise<Object|null>}
   */
  async findByEmailWithPassword(email) {
    return User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  }

  /**
   * Find user by id
   * @param {string} id - User ID
   * @returns {Promise<Object|null>}
   */
  async findById(id) {
    return User.findById(id);
  }

  /**
   * Update user details by id
   * @param {string} id - User ID
   * @param {Object} updateData - Data to update
   * @returns {Promise<Object|null>} Updated user
   */
  async updateById(id, updateData) {
    return User.findByIdAndUpdate(id, updateData, { new: true });
  }
}

module.exports = new UserRepository();
