import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  assignIncidentRequest,
  getIncidentDetailRequest,
  linkTicketsRequest,
  setMajorIncidentRequest,
  unlinkTicketRequest,
  updateIncidentRcaRequest,
  updateIncidentStatusRequest,
} from '../services/incidentService';
import { listTicketsRequest, listUsersRequest } from '../services/ticketService';
import SlaBadge from '../components/SlaBadge';
import { formatDateTime, getPriorityClass, getStatusClass } from '../utils/formatters';

const INCIDENT_STATUSES = ['Open', 'Investigating', 'Identified', 'Monitoring', 'Resolved', 'Closed'];

function IncidentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [detail, setDetail] = useState(null);
  const [responders, setResponders] = useState([]);
  const [availableTickets, setAvailableTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [status, setStatus] = useState('Open');
  const [ownerId, setOwnerId] = useState('');
  const [commanderId, setCommanderId] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [rca, setRca] = useState({
    rootCause: '',
    correctiveActions: '',
    preventiveActions: '',
  });

  const canWrite = user?.role === 'ADMIN' || user?.role === 'ENGINEER';

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getIncidentDetailRequest(id);
      const inc = res.data?.incident;
      setDetail(res.data);
      setStatus(inc?.status || 'Open');
      setOwnerId(inc?.owner?._id || '');
      setCommanderId(inc?.commander?._id || '');
      setRca({
        rootCause: inc?.rca?.rootCause || '',
        correctiveActions: inc?.rca?.correctiveActions || '',
        preventiveActions: inc?.rca?.preventiveActions || '',
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load incident details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      listUsersRequest({ isActive: 'true' })
        .then((res) => {
          const list = (res.data?.users || []).filter(
            (u) => u.role === 'ENGINEER' || u.role === 'ADMIN'
          );
          setResponders(list);
        })
        .catch(() => {});
    }
    if (canWrite) {
      listTicketsRequest({ limit: 50 })
        .then((res) => setAvailableTickets(res.data?.tickets || []))
        .catch(() => {});
    }
  }, [user?.role, canWrite]);

  const handleAssign = async () => {
    if (!ownerId && !commanderId) return;
    setBusy(true);
    try {
      await assignIncidentRequest(id, {
        ...(ownerId && { owner: ownerId }),
        ...(commanderId && { commander: commanderId }),
      });
      showSuccess('Incident assignment updated.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update assignment.'));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMajor = async () => {
    const nextMajor = !detail?.incident?.isMajorIncident;
    setBusy(true);
    try {
      await setMajorIncidentRequest(id, {
        isMajorIncident: nextMajor,
        ...(nextMajor && commanderId ? { commander: commanderId } : {}),
      });
      showSuccess(nextMajor ? 'Declared Major Incident.' : 'Cleared Major Incident flag.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update major incident status.'));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateIncidentStatusRequest(id, status);
      showSuccess(`Incident status updated to ${status}.`);
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update status.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLinkTicket = async () => {
    if (!selectedTicketId) return;
    setBusy(true);
    try {
      await linkTicketsRequest(id, [selectedTicketId]);
      setSelectedTicketId('');
      showSuccess('Ticket linked to incident.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to link ticket.'));
    } finally {
      setBusy(false);
    }
  };

  const handleUnlinkTicket = async (ticketId) => {
    setBusy(true);
    try {
      await unlinkTicketRequest(id, ticketId);
      showSuccess('Ticket unlinked.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to unlink ticket.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRca = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateIncidentRcaRequest(id, rca);
      showSuccess('RCA updated.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to save RCA.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="muted">Loading incident details...</p>;
  if (error || !detail?.incident) {
    return (
      <div className="stack-lg">
        <div className="alert alert-error">{error || 'Incident not found.'}</div>
        <Link to="/incidents">← Back to Incidents</Link>
      </div>
    );
  }

  const { incident, activities = [] } = detail;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <Link to="/incidents" className="muted" style={{ fontSize: '0.875rem' }}>
            ← Back to Incidents
          </Link>
          <h1 className="page-title" style={{ marginTop: '0.25rem' }}>
            {incident.incidentNumber}: {incident.title}
          </h1>
        </div>
        <div className="badge-group">
          {incident.isMajorIncident && <span className="badge badge-priority-critical">MAJOR INCIDENT</span>}
          <span className={getPriorityClass(incident.priority)}>{incident.priority}</span>
          <span className={getStatusClass(incident.status)}>{incident.status}</span>
          <SlaBadge sla={incident.sla} />
        </div>
      </div>

      <div className="detail-grid">
        <div className="stack-lg">
          <div className="card">
            <h3 className="card-heading">Incident Overview</h3>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{incident.description}</p>
            <div className="meta-row">
              <span><strong>Type:</strong> {incident.classification}</span>
              <span><strong>Impact:</strong> {incident.impact}</span>
              <span><strong>Urgency:</strong> {incident.urgency}</span>
              <span><strong>Owner:</strong> {incident.owner?.name || 'Unassigned'}</span>
              <span><strong>Commander:</strong> {incident.commander?.name || 'None'}</span>
              <span><strong>SLA Deadline:</strong> {formatDateTime(incident.slaDeadline)}</span>
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading">Linked Tickets ({incident.linkedTickets?.length || 0})</h3>
            {(incident.linkedTickets || []).length === 0 ? (
              <p className="muted">No linked tickets.</p>
            ) : (
              <ul className="timeline" style={{ marginBottom: '1rem' }}>
                {incident.linkedTickets.map((t) => (
                  <li key={t._id} className="timeline-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <Link to={`/tickets/${t._id}`}>
                        <strong>{t.ticketNumber}</strong>: {t.title}
                      </Link>
                      <div className="muted" style={{ fontSize: '0.8rem' }}>
                        {t.status} · {t.priority}
                      </div>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={busy}
                        onClick={() => handleUnlinkTicket(t._id)}
                      >
                        Unlink
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {canWrite && (
              <div className="inline-control">
                <select value={selectedTicketId} onChange={(e) => setSelectedTicketId(e.target.value)}>
                  <option value="">Select ticket to link...</option>
                  {availableTickets
                    .filter((t) => !t.linkedIncident)
                    .map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.ticketNumber} — {t.title}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || !selectedTicketId}
                  onClick={handleLinkTicket}
                >
                  Link
                </button>
              </div>
            )}
          </div>

          {canWrite && (
            <div className="card">
              <h3 className="card-heading">Root Cause Analysis (RCA)</h3>
              <form onSubmit={handleSaveRca} className="form-stack">
                <div className="form-group">
                  <label htmlFor="rootCause">Root Cause</label>
                  <textarea
                    id="rootCause"
                    rows={3}
                    value={rca.rootCause}
                    onChange={(e) => setRca((prev) => ({ ...prev, rootCause: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="correctiveActions">Corrective Actions</label>
                  <textarea
                    id="correctiveActions"
                    rows={2}
                    value={rca.correctiveActions}
                    onChange={(e) =>
                      setRca((prev) => ({ ...prev, correctiveActions: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="preventiveActions">Preventive Actions</label>
                  <textarea
                    id="preventiveActions"
                    rows={2}
                    value={rca.preventiveActions}
                    onChange={(e) =>
                      setRca((prev) => ({ ...prev, preventiveActions: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    Save RCA
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        <div className="stack-lg">
          {user?.role === 'ADMIN' && (
            <div className="card form-stack">
              <h3 className="card-heading" style={{ margin: 0 }}>Command &amp; Ownership</h3>
              <div className="form-group">
                <label htmlFor="ownerId">Incident Owner</label>
                <select id="ownerId" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                  <option value="">Select owner...</option>
                  {responders.map((r) => (
                    <option key={r._id} value={r._id}>{r.name} ({r.role})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="commanderId">Incident Commander</label>
                <select
                  id="commanderId"
                  value={commanderId}
                  onChange={(e) => setCommanderId(e.target.value)}
                >
                  <option value="">Select commander...</option>
                  {responders.map((r) => (
                    <option key={r._id} value={r._id}>{r.name} ({r.role})</option>
                  ))}
                </select>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={handleToggleMajor} disabled={busy}>
                  {incident.isMajorIncident ? 'Clear Major' : 'Declare Major'}
                </button>
                <button type="button" className="btn btn-primary" onClick={handleAssign} disabled={busy}>
                  Save Assignment
                </button>
              </div>
            </div>
          )}

          {canWrite && (
            <div className="card">
              <h3 className="card-heading">Lifecycle Status</h3>
              <form onSubmit={handleStatusUpdate} className="inline-control">
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {INCIDENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Update
                </button>
              </form>
            </div>
          )}

          <div className="card">
            <h3 className="card-heading">Activity Timeline</h3>
            {activities.length === 0 ? (
              <p className="muted">No activity recorded.</p>
            ) : (
              <ul className="timeline">
                {activities.map((act) => (
                  <li key={act._id} className="timeline-item">
                    <div className="timeline-action">{act.action.replace(/_/g, ' ')}</div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      {act.performedBy?.name || 'System'} · {formatDateTime(act.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default IncidentDetailPage;
