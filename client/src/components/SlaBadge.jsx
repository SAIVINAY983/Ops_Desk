import { formatDurationMs } from '../utils/formatters';

function SlaBadge({ sla }) {
  if (!sla) return null;

  if (sla.isStopped) {
    return (
      <span className={`badge ${sla.isOverdue ? 'badge-sla-overdue' : 'badge-sla-met'}`}>
        {sla.isOverdue ? `Breached (${formatDurationMs(sla.overdueMs)})` : 'SLA Met'}
      </span>
    );
  }

  if (sla.isOverdue) {
    return (
      <span className="badge badge-sla-overdue">
        Overdue by {formatDurationMs(sla.overdueMs)}
      </span>
    );
  }

  if (sla.isApproaching) {
    return (
      <span className="badge badge-sla-approaching">
        Due in {formatDurationMs(sla.remainingMs)}
      </span>
    );
  }

  return (
    <span className="badge badge-sla-ok">
      {formatDurationMs(sla.remainingMs)} left
    </span>
  );
}

export default SlaBadge;
