const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');
const userRepository = require('../repositories/user.repository');
const refreshTokenRepository = require('../repositories/refreshToken.repository');
const { ConflictError, UnauthorizedError, NotFoundError } = require('../utils/errors');

class AuthService {
  /**
   * Helper: Generate access and refresh token pair
   * @param {Object} user - User document
   * @returns {Promise<Object>} Object containing access & refresh tokens
   */
  async generateTokens(user) {
    const accessToken = jwt.sign(
      { id: user._id, email: user.email, jti: crypto.randomUUID() },
      config.jwt.secret,
      { expiresIn: `${config.jwt.accessExpirationMinutes}m` }
    );

    const refreshTokenString = jwt.sign(
      { id: user._id, jti: crypto.randomUUID() },
      config.jwt.refreshSecret,
      { expiresIn: `${config.jwt.refreshExpirationDays}d` }
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + config.jwt.refreshExpirationDays);

    // Save refresh token to MongoDB
    await refreshTokenRepository.create({
      user: user._id,
      token: refreshTokenString,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken: refreshTokenString,
    };
  }

  /**
   * Register a new user
   * @param {string} name - User's name
   * @param {string} email - User's email
   * @param {string} password - Raw password
   * @returns {Promise<Object>} Registered user and tokens
   */
  async register(name, email, password) {
    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      throw new ConflictError('Email already registered', 'EMAIL_ALREADY_EXISTS');
    }

    // Creating user; passwordHash gets hashed inside pre('save') hook
    const user = await userRepository.create({
      name,
      email,
      passwordHash: password,
    });

    // Strip passwordHash from return object
    const userObject = user.toObject();
    delete userObject.passwordHash;

    const tokens = await this.generateTokens(user);

    return {
      user: userObject,
      tokens,
    };
  }

  /**
   * Log in user
   * @param {string} email - User email
   * @param {string} password - Raw password
   * @returns {Promise<Object>} User details and new token pair
   */
  async login(email, password) {
    const user = await userRepository.findByEmailWithPassword(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('User account is deactivated', 'ACCOUNT_DEACTIVATED');
    }

    const isMatch = await user.isPasswordMatch(password);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    // Update lastSeen field
    user.lastSeen = new Date();
    await user.save();

    const userObject = user.toObject();
    delete userObject.passwordHash;

    const tokens = await this.generateTokens(user);

    return {
      user: userObject,
      tokens,
    };
  }

  /**
   * Refresh session tokens
   * @param {string} refreshTokenString - Old refresh token
   * @returns {Promise<Object>} New user details and rotated token pair
   */
  async refresh(refreshTokenString) {
    let decoded;
    try {
      decoded = jwt.verify(refreshTokenString, config.jwt.refreshSecret);
    } catch (error) {
      throw new UnauthorizedError('Invalid refresh token signature', 'INVALID_REFRESH_TOKEN');
    }

    // Verify token exists in database (has not been rotated or revoked)
    const tokenDoc = await refreshTokenRepository.findByToken(refreshTokenString);
    if (!tokenDoc) {
      throw new UnauthorizedError('Refresh token has been revoked or expired', 'INVALID_REFRESH_TOKEN');
    }

    // Check if token expired
    if (new Date() > tokenDoc.expiresAt) {
      await refreshTokenRepository.deleteByToken(refreshTokenString);
      throw new UnauthorizedError('Refresh token expired', 'EXPIRED_REFRESH_TOKEN');
    }

    const user = await userRepository.findById(tokenDoc.user);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('User is no longer active or exists', 'USER_UNAVAILABLE');
    }

    // Token rotation: delete old refresh token
    await refreshTokenRepository.deleteByToken(refreshTokenString);

    // Generate new tokens
    const tokens = await this.generateTokens(user);

    const userObject = user.toObject();
    return {
      user: userObject,
      tokens,
    };
  }

  /**
   * Revoke/Delete session refresh token
   * @param {string} refreshTokenString - Refresh token value
   * @returns {Promise<void>}
   */
  async logout(refreshTokenString) {
    await refreshTokenRepository.deleteByToken(refreshTokenString);
  }
}

module.exports = new AuthService();
