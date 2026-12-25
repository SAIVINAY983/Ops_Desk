import {
  validateAssignIncidentInput,
  validateCreateIncidentInput,
  validateIncidentListQuery,
  validateIncidentStatusInput,
  validateLinkTicketsInput,
  validateMajorIncidentInput,
  validateObjectId,
  validateRcaInput,
  validateUpdateIncidentInput,
} from '../validators/incident.validator.js';
import * as incidentService from '../services/incident.service.js';

export const createIncident = async (req, res, next) => {
  try {
    const input = validateCreateIncidentInput(req.body);
    const incident = await incidentService.createIncident(input, req.user);
    res.status(201).json({
      success: true,
      message: 'Incident created successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const listIncidents = async (req, res, next) => {
  try {
    const queryOptions = validateIncidentListQuery(req.query);
    const result = await incidentService.listIncidents(queryOptions, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getIncidentById = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const result = await incidentService.getIncidentById(id, req.user);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateIncident = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const updates = validateUpdateIncidentInput(req.body);
    const incident = await incidentService.updateIncident(id, updates, req.user);
    res.status(200).json({
      success: true,
      message: 'Incident updated successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const setMajorIncident = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const input = validateMajorIncidentInput(req.body);
    const incident = await incidentService.setMajorIncident(id, input, req.user);
    res.status(200).json({
      success: true,
      message: 'Major incident status updated successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const assignIncident = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const input = validateAssignIncidentInput(req.body);
    const incident = await incidentService.assignIncident(id, input, req.user);
    res.status(200).json({
      success: true,
      message: 'Incident assignment updated successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const updateIncidentStatus = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const input = validateIncidentStatusInput(req.body);
    const incident = await incidentService.updateIncidentStatus(id, input, req.user);
    res.status(200).json({
      success: true,
      message: 'Incident status updated successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const linkTickets = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const { ticketIds } = validateLinkTicketsInput(req.body);
    const incident = await incidentService.linkTickets(id, ticketIds, req.user);
    res.status(200).json({
      success: true,
      message: 'Ticket(s) linked successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const unlinkTicket = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const ticketId = validateObjectId(req.params.ticketId, 'ticket ID');
    const incident = await incidentService.unlinkTicket(id, ticketId, req.user);
    res.status(200).json({
      success: true,
      message: 'Ticket unlinked successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const updateRca = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const rcaUpdates = validateRcaInput(req.body);
    const incident = await incidentService.updateRca(id, rcaUpdates, req.user);
    res.status(200).json({
      success: true,
      message: 'RCA updated successfully.',
      data: { incident },
    });
  } catch (error) {
    next(error);
  }
};

export const getIncidentActivity = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.id, 'incident ID');
    const activities = await incidentService.getIncidentActivity(id, req.user);
    res.status(200).json({
      success: true,
      data: { activities },
    });
  } catch (error) {
    next(error);
  }
};
