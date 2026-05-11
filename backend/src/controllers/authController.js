const User = require('../models/User');
const { sendTokenResponse, verifyRefreshToken, generateAccessToken, generateRefreshToken } = require('../utils/jwt');
const { sendSuccess, sendError } = require('../utils/response');

// @route   POST /api/v1/auth/register
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return sendError(res, 'An account with this email already exists.', 409);
    }

    const user = await User.create({ name, email, password });

    return sendTokenResponse(user, 201, res, 'Account created successfully');
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/v1/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    if (!user.isActive) {
      return sendError(res, 'Your account has been deactivated.', 403);
    }

    user.lastLogin = new Date();
    await user.save();

    // Strip password from response
    const userResponse = await User.findById(user._id);
    return sendTokenResponse(userResponse, 200, res, 'Login successful');
  } catch (error) {
    next(error);
  }
};

// @route   POST /api/v1/auth/refresh
const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return sendError(res, 'Refresh token required.', 400);
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      return sendError(res, 'Invalid or expired refresh token.', 401);
    }

    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return sendError(res, 'User not found or inactive.', 401);
    }

    const accessToken = generateAccessToken(user._id, user.role);
    const newRefreshToken = generateRefreshToken(user._id);

    return sendSuccess(res, { accessToken, refreshToken: newRefreshToken }, 'Token refreshed');
  } catch (error) {
    next(error);
  }
};

// @route   GET /api/v1/auth/me
const getMe = async (req, res) => {
  return sendSuccess(res, { user: req.user }, 'User profile retrieved');
};

// @route   PUT /api/v1/auth/me
const updateMe = async (req, res, next) => {
  try {
    const { name } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name },
      { new: true, runValidators: true }
    );
    return sendSuccess(res, { user }, 'Profile updated');
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, refresh, getMe, updateMe };
