export const SLA_HOURS_BY_PRIORITY = Object.freeze({
  Critical: 4,
  High: 8,
  Medium: 24,
  Low: 48,
});

export const APPROACHING_SLA_MS = 2 * 60 * 60 * 1000;
export const STOPPED_SLA_STATUSES = Object.freeze(['Resolved', 'Closed']);

export const calculateSlaDeadline = (baseDate, priority = 'Medium') => {
  const hours = SLA_HOURS_BY_PRIORITY[priority] ?? SLA_HOURS_BY_PRIORITY.Medium;
  return new Date(new Date(baseDate).getTime() + hours * 60 * 60 * 1000);
};

export const computeSlaMeta = (ticket, now = new Date()) => {
  const deadline = ticket.slaDeadline ? new Date(ticket.slaDeadline) : null;
  if (!deadline) {
    return {
      isStopped: false,
      isOverdue: false,
      isApproaching: false,
      remainingMs: 0,
      overdueMs: 0,
    };
  }

  const isStopped = STOPPED_SLA_STATUSES.includes(ticket.status);
  if (isStopped) {
    const endTime = ticket.resolvedAt || ticket.closedAt || ticket.updatedAt || now;
    const diffAtStop = deadline.getTime() - new Date(endTime).getTime();
    const isOverdue = Boolean(ticket.slaBreached || diffAtStop < 0);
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
  const isApproaching = !isOverdue && diff <= APPROACHING_SLA_MS;

  return {
    isStopped: false,
    isOverdue,
    isApproaching,
    remainingMs: Math.max(0, diff),
    overdueMs: Math.max(0, -diff),
  };
};
