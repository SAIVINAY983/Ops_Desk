import Notification from '../models/Notification.js';
import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export const createNotifications = async ({
  recipientId,
  recipientRole,
  title,
  message,
  type = 'WORKFLOW',
  targetType = null,
  targetId = null,
}) => {
  let recipientIds = [];

  if (recipientId) {
    recipientIds = [recipientId];
  } else if (recipientRole && Object.values(USER_ROLES).includes(recipientRole)) {
    const users = await User.find({ role: recipientRole, isActive: true }).select('_id');
    recipientIds = users.map((u) => u._id);
  } else {
    const admins = await User.find({ role: USER_ROLES.ADMIN, isActive: true }).select('_id');
    recipientIds = admins.map((u) => u._id);
  }

  if (recipientIds.length === 0) return [];

  const docs = recipientIds.map((id) => ({
    recipient: id,
    title,
    message,
    type,
    targetType,
    targetId,
  }));

  return Notification.insertMany(docs);
};

export const listMyNotifications = async (userId, { limit = 30 } = {}) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ recipient: userId }).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return { notifications, unreadCount };
};

export const markNotificationRead = async (notificationId, userId) => {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new AppError('Notification not found.', 404);
  }

  if (String(notification.recipient) !== String(userId)) {
    throw new AppError('Access denied. You can only manage your own notifications.', 403);
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return notification;
};
