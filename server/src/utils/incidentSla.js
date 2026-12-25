export const INCIDENT_SLA_HOURS_BY_PRIORITY = Object.freeze({
  Critical: 2,
  High: 4,
  Medium: 12,
  Low: 24,
});

export const INCIDENT_APPROACHING_SLA_MS = 60 * 60 * 1000; // 1 hour
export const STOPPED_INCIDENT_SLA_STATUSES = Object.freeze(['Resolved', 'Closed']);

export const calculateIncidentSlaDeadline = (baseDate, priority = 'Medium') => {
  const hours = INCIDENT_SLA_HOURS_BY_PRIORITY[priority] ?? INCIDENT_SLA_HOURS_BY_PRIORITY.Medium;
  return new Date(new Date(baseDate).getTime() + hours * 60 * 60 * 1000);
};

export const computeIncidentSlaMeta = (incident, now = new Date()) => {
  const deadline = incident.slaDeadline ? new Date(incident.slaDeadline) : null;
  if (!deadline) {
    return {
      isStopped: false,
      isOverdue: false,
      isApproaching: false,
      remainingMs: 0,
      overdueMs: 0,
    };
  }

  const isStopped = STOPPED_INCIDENT_SLA_STATUSES.includes(incident.status);
  if (isStopped) {
    const endTime = incident.resolvedAt || incident.closedAt || incident.updatedAt || now;
    const diffAtStop = deadline.getTime() - new Date(endTime).getTime();
    const isOverdue = Boolean(incident.slaBreached || diffAtStop < 0);
    return {
      isStopped: true,
      isOverdue,
      isApproaching: false,
      remainingMs: 0,
      overdueMs: isOverdue ? Math.max(0, -diffAtStop) : 0,
    };
  }

  const diff = deadline.getTime() - now.getTime();
  const isOverdue = diff < 0;
  const isApproaching = !isOverdue && diff <= INCIDENT_APPROACHING_SLA_MS;

  return {
    isStopped: false,
    isOverdue,
    isApproaching,
    remainingMs: Math.max(0, diff),
    overdueMs: Math.max(0, -diff),
  };
};
