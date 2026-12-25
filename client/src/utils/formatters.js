export const TICKET_CATEGORIES = ['Hardware', 'Software', 'Network', 'Access', 'Other'];
export const TICKET_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const TICKET_STATUSES = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];

export const SLA_HOURS_BY_PRIORITY = {
  Critical: 4,
  High: 8,
  Medium: 24,
  Low: 48,
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

export const formatDurationMs = (ms) => {
  if (!ms || ms <= 0) return '0m';
  const totalMinutes = Math.floor(ms / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export const getStatusClass = (status) =>
  `badge badge-status-${String(status || '').toLowerCase().replace(/\s+/g, '-')}`;

export const getPriorityClass = (priority) =>
  `badge badge-priority-${String(priority || '').toLowerCase()}`;
