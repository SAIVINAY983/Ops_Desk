import Feedback from '../models/Feedback.js';
import Ticket from '../models/Ticket.js';
import { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const TICKET_POPULATE = 'ticketNumber title status priority';
const USER_POPULATE = 'name email role';

const populateFeedback = (query) =>
  query.populate('ticket', TICKET_POPULATE).populate('submittedBy', USER_POPULATE);

export const submitFeedback = async ({ ticketId, rating, comment }, user) => {
  if (user.role !== USER_ROLES.EMPLOYEE) {
    throw new AppError('Only employees can submit ticket feedback.', 403);
  }

  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  if (String(ticket.createdBy) !== String(user._id)) {
    throw new AppError('You can only submit feedback for tickets you created.', 403);
  }

  if (!['Resolved', 'Closed'].includes(ticket.status)) {
    throw new AppError('Feedback can only be submitted for Resolved or Closed tickets.', 400);
  }

  const existing = await Feedback.findOne({ ticket: ticket._id });
  if (existing) {
    throw new AppError('Feedback has already been submitted for this ticket.', 409);
  }

  const feedback = await Feedback.create({
    ticket: ticket._id,
    submittedBy: user._id,
    rating,
    comment,
  });

  return populateFeedback(Feedback.findById(feedback._id));
};

export const getMyFeedback = async (userId, { page = 1, limit = 10 } = {}) => {
  const skip = (page - 1) * limit;
  const [feedback, totalRecords] = await Promise.all([
    populateFeedback(Feedback.find({ submittedBy: userId }))
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Feedback.countDocuments({ submittedBy: userId }),
  ]);

  return {
    feedback,
    pagination: {
      totalRecords,
      currentPage: page,
      totalPages: Math.ceil(totalRecords / limit) || 1,
      limit,
    },
  };
};

export const getFeedbackByTicket = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  if (user.role === USER_ROLES.EMPLOYEE && String(ticket.createdBy) !== String(user._id)) {
    throw new AppError('Access denied.', 403);
  }

  const feedback = await populateFeedback(Feedback.findOne({ ticket: ticket._id }));
  return feedback || null;
};

export const getFeedbackById = async (feedbackId, user) => {
  const feedback = await populateFeedback(Feedback.findById(feedbackId));
  if (!feedback) {
    throw new AppError('Feedback not found.', 404);
  }

  if (
    user.role === USER_ROLES.EMPLOYEE &&
    String(feedback.submittedBy?._id || feedback.submittedBy) !== String(user._id)
  ) {
    throw new AppError('Access denied.', 403);
  }

  return feedback;
};

export const listAllFeedback = async ({ filters, page, limit }) => {
  const query = {};
  if (filters.rating !== undefined) query.rating = filters.rating;
  if (filters.ticketId) query.ticket = filters.ticketId;

  if (filters.startDate || filters.endDate) {
    query.createdAt = {};
    if (filters.startDate) query.createdAt.$gte = filters.startDate;
    if (filters.endDate) query.createdAt.$lte = filters.endDate;
  }

  const skip = (page - 1) * limit;
  const [feedback, totalRecords] = await Promise.all([
    populateFeedback(Feedback.find(query)).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Feedback.countDocuments(query),
  ]);

  return {
    feedback,
    pagination: {
      totalRecords,
      currentPage: page,
      totalPages: Math.ceil(totalRecords / limit) || 1,
      limit,
    },
  };
};

export const getFeedbackAnalytics = async () => {
  const [result] = await Feedback.aggregate([
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalResponses: { $sum: 1 },
              averageRating: { $avg: '$rating' },
            },
          },
        ],
        distribution: [
          { $group: { _id: '$rating', count: { $sum: 1 } } },
        ],
      },
    },
  ]);

  const rawSummary = result?.summary?.[0] || { totalResponses: 0, averageRating: 0 };
  const countMap = new Map((result?.distribution || []).map((d) => [d._id, d.count]));
  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: countMap.get(rating) || 0,
  }));

  return {
    totalResponses: rawSummary.totalResponses,
    averageRating: rawSummary.averageRating
      ? Number(rawSummary.averageRating.toFixed(2))
      : 0,
    distribution,
  };
};
