const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/response');

class AuthController {
  /**
   * Register a new user account
   */
  register = async (req, res, next) => {
    try {
      const { name, email, password } = req.body;
      const result = await authService.register(name, email, password);
      return sendSuccess(res, 201, 'User registered successfully', result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Log in user
   */
  login = async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);
      return sendSuccess(res, 200, 'Login successful', result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Refresh session tokens
   */
  refresh = async (req, res, next) => {
    try {
      const { refreshToken } = req.body;
      const result = await authService.refresh(refreshToken);
      return sendSuccess(res, 200, 'Tokens refreshed successfully', result);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Log out user
   */
  logout = async (req, res, next) => {
    try {
      const { refreshToken } = req.body;
      await authService.logout(refreshToken);
      return sendSuccess(res, 200, 'Logout successful');
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get authenticated user profile details
   */
  getMe = async (req, res, next) => {
    try {
      const user = req.user.toObject();
      return sendSuccess(res, 200, 'User profile retrieved successfully', { user });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = new AuthController();
