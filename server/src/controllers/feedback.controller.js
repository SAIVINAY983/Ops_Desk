import * as feedbackService from '../services/feedback.service.js';
import {
  validateCreateFeedbackInput,
  validateFeedbackListQuery,
  validateObjectId,
} from '../validators/feedback.validator.js';

export const submitFeedback = async (req, res, next) => {
  try {
    const input = validateCreateFeedbackInput(req.body);
    const feedback = await feedbackService.submitFeedback(input, req.user);
    res.status(201).json({
      success: true,
      message: 'Feedback submitted successfully.',
      data: { feedback },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyFeedback = async (req, res, next) => {
  try {
    const { page, limit } = validateFeedbackListQuery(req.query);
    const result = await feedbackService.getMyFeedback(req.user._id, { page, limit });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getFeedbackByTicket = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.ticketId, 'ticketId');
    const feedback = await feedbackService.getFeedbackByTicket(ticketId, req.user);
    res.status(200).json({ success: true, data: { feedback } });
  } catch (error) {
    next(error);
  }
};

export const getFeedbackById = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'feedback ID');
    const feedback = await feedbackService.getFeedbackById(id, req.user);
    res.status(200).json({ success: true, data: { feedback } });
  } catch (error) {
    next(error);
  }
};

export const listAllFeedback = async (req, res, next) => {
  try {
    const queryOptions = validateFeedbackListQuery(req.query);
    const result = await feedbackService.listAllFeedback(queryOptions);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getFeedbackAnalytics = async (_req, res, next) => {
  try {
    const analytics = await feedbackService.getFeedbackAnalytics();
    res.status(200).json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
};
