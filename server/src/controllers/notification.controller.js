import * as notificationService from '../services/notification.service.js';
import { validateObjectId } from '../validators/workflow.validator.js';

export const listMyNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.listMyNotifications(req.user._id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'notification ID');
    const notification = await notificationService.markNotificationRead(id, req.user._id);
    res.status(200).json({
      success: true,
      data: { notification },
    });
  } catch (error) {
    next(error);
  }
};
