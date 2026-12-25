import {
  validateAssignTicketInput,
  validateCommentInput,
  validateCreateTicketInput,
  validateObjectId,
  validateStatusUpdateInput,
  validateTicketListQuery,
  validateUpdateTicketInput,
} from '../validators/ticket.validator.js';
import * as ticketService from '../services/ticket.service.js';

export const createTicket = async (req, res, next) => {
  try {
    const input = validateCreateTicketInput(req.body);
    const ticket = await ticketService.createTicket(input, req.user);
    res.status(201).json({
      success: true,
      message: 'Ticket created successfully.',
      data: { ticket },
    });
  } catch (error) {
    next(error);
  }
};

export const listTickets = async (req, res, next) => {
  try {
    const queryOptions = validateTicketListQuery(req.query);
    const result = await ticketService.listTickets(queryOptions, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getTicketById = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const result = await ticketService.getTicketById(ticketId, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateTicket = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const updates = validateUpdateTicketInput(req.body, req.user.role);
    const ticket = await ticketService.updateTicket(ticketId, updates, req.user);
    res.status(200).json({
      success: true,
      message: 'Ticket updated successfully.',
      data: { ticket },
    });
  } catch (error) {
    next(error);
  }
};

export const assignTicket = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const { assignedTo } = validateAssignTicketInput(req.body);
    const ticket = await ticketService.assignTicket(ticketId, assignedTo, req.user);
    res.status(200).json({
      success: true,
      message: 'Ticket assigned successfully.',
      data: { ticket },
    });
  } catch (error) {
    next(error);
  }
};

export const updateTicketStatus = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const input = validateStatusUpdateInput(req.body);
    const ticket = await ticketService.updateTicketStatus(ticketId, input, req.user);
    res.status(200).json({
      success: true,
      message: 'Ticket status updated successfully.',
      data: { ticket },
    });
  } catch (error) {
    next(error);
  }
};

export const addComment = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const input = validateCommentInput(req.body);
    const comment = await ticketService.addComment(ticketId, input, req.user);
    res.status(201).json({
      success: true,
      message: 'Comment added successfully.',
      data: { comment },
    });
  } catch (error) {
    next(error);
  }
};

export const getComments = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const comments = await ticketService.getComments(ticketId, req.user);
    res.status(200).json({
      success: true,
      data: { comments },
    });
  } catch (error) {
    next(error);
  }
};

export const getActivityHistory = async (req, res, next) => {
  try {
    const ticketId = validateObjectId(req.params.id, 'ticket ID');
    const activities = await ticketService.getActivityHistory(ticketId, req.user);
    res.status(200).json({
      success: true,
      data: { activities },
    });
  } catch (error) {
    next(error);
  }
};
