const Notification = require("../models/Notification");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { isValidObjectId } = require("../utils/validators");

/**
 * GET /api/notifications
 */
const listMyNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  res.status(200).json({
    success: true,
    unreadCount,
    count: notifications.length,
    notifications,
  });
});

/**
 * PATCH /api/notifications/:id/read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid notification ID.");
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: id, user: req.user._id },
    { isRead: true },
    { returnDocument: "after" }
  );

  if (!notification) {
    throw new ApiError(404, "Notification not found.");
  }

  res.status(200).json({
    success: true,
    notification,
  });
});

/**
 * PATCH /api/notifications/read-all
 */
const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { isRead: true }
  );

  res.status(200).json({
    success: true,
    message: "All notifications marked as read.",
  });
});

module.exports = { listMyNotifications, markAsRead, markAllRead };
