const Task = require('../models/Task');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');

// @route  GET /api/v1/tasks
// Users see only their tasks; admins see all
const getTasks = async (req, res, next) => {
  try {
    const { status, priority, page = 1, limit = 10, search, sortBy = 'createdAt', order = 'desc' } = req.query;

    const filter = req.user.role === 'admin' ? {} : { owner: req.user._id };

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (search) filter.title = { $regex: search, $options: 'i' };

    const skip = (page - 1) * limit;
    const sortOrder = order === 'asc' ? 1 : -1;

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(parseInt(limit))
        .populate('owner', 'name email'),
      Task.countDocuments(filter),
    ]);

    return sendPaginated(res, tasks, total, page, limit, 'Tasks retrieved');
  } catch (error) {
    next(error);
  }
};

// @route  GET /api/v1/tasks/:id
const getTaskById = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, owner: req.user._id };

    const task = await Task.findOne(filter).populate('owner', 'name email');
    if (!task) return sendError(res, 'Task not found.', 404);

    return sendSuccess(res, { task }, 'Task retrieved');
  } catch (error) {
    next(error);
  }
};

// @route  POST /api/v1/tasks
const createTask = async (req, res, next) => {
  try {
    const task = await Task.create({ ...req.body, owner: req.user._id });
    return sendSuccess(res, { task }, 'Task created', 201);
  } catch (error) {
    next(error);
  }
};

// @route  PUT /api/v1/tasks/:id
const updateTask = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, owner: req.user._id };

    const allowed = ['title', 'description', 'status', 'priority', 'dueDate', 'tags'];
    const updates = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    const task = await Task.findOneAndUpdate(filter, updates, {
      new: true,
      runValidators: true,
    }).populate('owner', 'name email');

    if (!task) return sendError(res, 'Task not found or unauthorized.', 404);

    return sendSuccess(res, { task }, 'Task updated');
  } catch (error) {
    next(error);
  }
};

// @route  DELETE /api/v1/tasks/:id
const deleteTask = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, owner: req.user._id };

    const task = await Task.findOneAndDelete(filter);
    if (!task) return sendError(res, 'Task not found or unauthorized.', 404);

    return sendSuccess(res, {}, 'Task deleted');
  } catch (error) {
    next(error);
  }
};

// @route  GET /api/v1/tasks/stats  (admin only)
const getStats = async (req, res, next) => {
  try {
    const [statusStats, priorityStats, total] = await Promise.all([
      Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Task.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
      Task.countDocuments(),
    ]);

    return sendSuccess(res, { total, byStatus: statusStats, byPriority: priorityStats }, 'Stats retrieved');
  } catch (error) {
    next(error);
  }
};

module.exports = { getTasks, getTaskById, createTask, updateTask, deleteTask, getStats };
