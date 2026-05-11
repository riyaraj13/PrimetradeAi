const User = require('../models/User');
const Task = require('../models/Task');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');

// @route  GET /api/v1/admin/users
const getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      User.countDocuments(filter),
    ]);

    return sendPaginated(res, users, total, page, limit, 'Users retrieved');
  } catch (error) {
    next(error);
  }
};

// @route  PUT /api/v1/admin/users/:id/role
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) {
      return sendError(res, 'Invalid role. Must be user or admin.', 400);
    }
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, 'Cannot change your own role.', 400);
    }

    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    if (!user) return sendError(res, 'User not found.', 404);

    return sendSuccess(res, { user }, `Role updated to ${role}`);
  } catch (error) {
    next(error);
  }
};

// @route  PUT /api/v1/admin/users/:id/status
const toggleUserStatus = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, 'Cannot deactivate yourself.', 400);
    }
    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, 'User not found.', 404);

    user.isActive = !user.isActive;
    await user.save();

    return sendSuccess(res, { user }, `User ${user.isActive ? 'activated' : 'deactivated'}`);
  } catch (error) {
    next(error);
  }
};

// @route  GET /api/v1/admin/dashboard
const getDashboard = async (req, res, next) => {
  try {
    const [
      totalUsers, totalTasks, activeUsers,
      tasksByStatus, recentUsers
    ] = await Promise.all([
      User.countDocuments(),
      Task.countDocuments(),
      User.countDocuments({ isActive: true }),
      Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.find().sort({ createdAt: -1 }).limit(5).select('name email role createdAt'),
    ]);

    return sendSuccess(res, {
      stats: { totalUsers, totalTasks, activeUsers },
      tasksByStatus,
      recentUsers,
    }, 'Dashboard data retrieved');
  } catch (error) {
    next(error);
  }
};

module.exports = { getAllUsers, updateUserRole, toggleUserStatus, getDashboard };
