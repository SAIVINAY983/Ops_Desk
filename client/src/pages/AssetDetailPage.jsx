import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  addAssetDependencyRequest,
  assignAssetRequest,
  getAssetByIdRequest,
  getAssetHistoryRequest,
  getAssetIncidentsRequest,
  getAssetMaintenanceRequest,
  getAssetTicketsRequest,
  listAssetsRequest,
  logAssetMaintenanceRequest,
  removeAssetDependencyRequest,
  updateAssetStatusRequest,
} from '../services/assetService';
import { listUsersRequest } from '../services/ticketService';
import { formatDateTime } from '../utils/formatters';

function AssetDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [asset, setAsset] = useState(null);
  const [users, setUsers] = useState([]);
  const [allAssets, setAllAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [assignUserId, setAssignUserId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [depId, setDepId] = useState('');
  const [maintForm, setMaintForm] = useState({
    maintenanceType: 'Preventive',
    summary: '',
    cost: 0,
    moveToMaintenance: false,
  });

  const [historyData, setHistoryData] = useState({ history: [], pagination: { currentPage: 1, totalPages: 1 } });
  const [maintData, setMaintData] = useState({ maintenanceLogs: [], pagination: { currentPage: 1, totalPages: 1 } });
  const [ticketData, setTicketData] = useState({ tickets: [], pagination: { currentPage: 1, totalPages: 1 } });
  const [incidentData, setIncidentData] = useState({ incidents: [], pagination: { currentPage: 1, totalPages: 1 } });

  const [historyPage, setHistoryPage] = useState(1);
  const [maintPage, setMaintPage] = useState(1);
  const [ticketPage, setTicketPage] = useState(1);
  const [incidentPage, setIncidentPage] = useState(1);

  const [historyLoading, setHistoryLoading] = useState(false);
  const [maintLoading, setMaintLoading] = useState(false);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [incidentLoading, setIncidentLoading] = useState(false);

  const canMaintain = user?.role === 'ADMIN' || user?.role === 'ENGINEER';

  const loadHistory = useCallback(async (page) => {
    setHistoryLoading(true);
    try {
      const res = await getAssetHistoryRequest(id, { page, limit: 5 });
      setHistoryData(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load asset history.'));
    } finally {
      setHistoryLoading(false);
    }
  }, [id, showError]);

  const loadMaintenance = useCallback(async (page) => {
    setMaintLoading(true);
    try {
      const res = await getAssetMaintenanceRequest(id, { page, limit: 5 });
      setMaintData(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load maintenance logs.'));
    } finally {
      setMaintLoading(false);
    }
  }, [id, showError]);

  const loadTickets = useCallback(async (page) => {
    setTicketLoading(true);
    try {
      const res = await getAssetTicketsRequest(id, { page, limit: 5 });
      setTicketData(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load related tickets.'));
    } finally {
      setTicketLoading(false);
    }
  }, [id, showError]);

  const loadIncidents = useCallback(async (page) => {
    setIncidentLoading(true);
    try {
      const res = await getAssetIncidentsRequest(id, { page, limit: 5 });
      setIncidentData(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load related incidents.'));
    } finally {
      setIncidentLoading(false);
    }
  }, [id, showError]);

  const loadAsset = useCallback(async () => {
    setLoading(true);
    try {
      const assetRes = await getAssetByIdRequest(id);
      setAsset(assetRes.data?.asset || null);
      setAssignUserId(assetRes.data?.asset?.assignedTo?._id || '');
    } catch (err) {
      showError(getErrorMessage(err, 'Unable to load asset.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadAsset();
  }, [loadAsset]);

  useEffect(() => {
    loadHistory(historyPage);
  }, [loadHistory, historyPage]);

  useEffect(() => {
    loadMaintenance(maintPage);
  }, [loadMaintenance, maintPage]);

  useEffect(() => {
    loadTickets(ticketPage);
  }, [loadTickets, ticketPage]);

  useEffect(() => {
    loadIncidents(incidentPage);
  }, [loadIncidents, incidentPage]);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      listUsersRequest({ isActive: 'true' })
        .then((res) => setUsers(res.data?.users || []))
        .catch(() => {});
    }
    if (canMaintain) {
      listAssetsRequest({ limit: 50 })
        .then((res) => setAllAssets(res.data?.assets || []))
        .catch(() => {});
    }
  }, [user?.role, canMaintain]);

  const handleAssignOrTransfer = async (actionType) => {
    setBusy(true);
    try {
      await assignAssetRequest(id, {
        action: actionType,
        assignedTo: actionType === 'return' ? null : assignUserId,
        notes: assignNotes,
      });
      showSuccess('Asset assignment updated.');
      setAssignNotes('');
      await Promise.all([loadAsset(), loadHistory(historyPage)]);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update assignment.'));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setBusy(true);
    try {
      await updateAssetStatusRequest(id, { status: nextStatus });
      showSuccess(`Status updated to ${nextStatus}.`);
      await Promise.all([loadAsset(), loadHistory(historyPage)]);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update status.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLogMaintenance = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await logAssetMaintenanceRequest(id, maintForm);
      showSuccess('Maintenance record logged.');
      setMaintForm({ maintenanceType: 'Preventive', summary: '', cost: 0, moveToMaintenance: false });
      await Promise.all([loadAsset(), loadMaintenance(maintPage), loadHistory(historyPage)]);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to log maintenance.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddDependency = async () => {
    if (!depId) return;
    setBusy(true);
    try {
      await addAssetDependencyRequest(id, depId);
      setDepId('');
      showSuccess('Dependency added.');
      await Promise.all([loadAsset(), loadHistory(historyPage)]);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to add dependency.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDependency = async (targetDepId) => {
    setBusy(true);
    try {
      await removeAssetDependencyRequest(id, targetDepId);
      showSuccess('Dependency removed.');
      await Promise.all([loadAsset(), loadHistory(historyPage)]);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to remove dependency.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="muted">Loading asset details...</p>;
  if (!asset) return <Link to="/assets">← Back to Assets</Link>;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <Link to="/assets" className="muted" style={{ fontSize: '0.875rem' }}>
            ← Back to Assets
          </Link>
          <h1 className="page-title" style={{ marginTop: '0.25rem' }}>
            {asset.assetTag}: {asset.name}
          </h1>
        </div>
        <span className="badge badge-status-open">{asset.status}</span>
      </div>

      <div className="detail-grid">
        <div className="stack-lg">
          <div className="card">
            <h3 className="card-heading">Asset Specification</h3>
            <div className="meta-row" style={{ borderTop: 0, paddingTop: 0, marginTop: 0 }}>
              <span><strong>Type:</strong> {asset.assetType}</span>
              <span><strong>Category:</strong> {asset.category}</span>
              <span><strong>Identifier:</strong> <code>{asset.serialNumber || asset.licenseKey || '—'}</code></span>
              <span><strong>Owner:</strong> {asset.assignedTo?.name || 'Unassigned'}</span>
              <span><strong>Vendor:</strong> {asset.vendor || '—'}</span>
              <span><strong>Warranty Expiry:</strong> {formatDateTime(asset.purchaseInfo?.warrantyExpiryDate)}</span>
            </div>
          </div>

          <div className="card">
            <h3 className="card-heading">Dependencies ({asset.dependencies?.length || 0})</h3>
            {(asset.dependencies || []).length === 0 ? (
              <p className="muted">No upstream dependencies mapped.</p>
            ) : (
              <ul className="timeline" style={{ marginBottom: '1rem' }}>
                {asset.dependencies.map((d) => (
                  <li key={d._id} className="timeline-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link to={`/assets/${d._id}`}>
                      <strong>{d.assetTag}</strong> — {d.name} ({d.status})
                    </Link>
                    {canMaintain && (
                      <button type="button" className="btn btn-outline" onClick={() => handleRemoveDependency(d._id)} disabled={busy}>
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {canMaintain && (
              <div className="inline-control">
                <select value={depId} onChange={(e) => setDepId(e.target.value)}>
                  <option value="">Select dependency asset...</option>
                  {allAssets
                    .filter((a) => a._id !== asset._id)
                    .map((a) => (
                      <option key={a._id} value={a._id}>{a.assetTag} — {a.name}</option>
                    ))}
                </select>
                <button type="button" className="btn btn-primary" onClick={handleAddDependency} disabled={busy || !depId}>
                  Add
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="card-heading">Maintenance Logs ({maintData.pagination?.totalRecords || 0})</h3>
            {maintLoading ? (
              <p className="muted">Loading maintenance logs...</p>
            ) : maintData.maintenanceLogs.length === 0 ? (
              <p className="muted">No maintenance records.</p>
            ) : (
              <ul className="timeline">
                {maintData.maintenanceLogs.map((m) => (
                  <li key={m._id} className="timeline-item">
                    <div className="timeline-action">{m.maintenanceType}: {m.summary}</div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      {m.performedBy?.name} · {formatDateTime(m.performedAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {maintData.pagination?.totalPages > 1 && (
              <div className="pagination" style={{ marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={maintLoading || maintPage <= 1}
                  onClick={() => setMaintPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="muted">
                  Page {maintData.pagination.currentPage} of {maintData.pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={maintLoading || maintPage >= maintData.pagination.totalPages}
                  onClick={() => setMaintPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="card-heading">Related Tickets ({ticketData.pagination?.totalRecords || 0})</h3>
            {ticketLoading ? (
              <p className="muted">Loading related tickets...</p>
            ) : ticketData.tickets.length === 0 ? (
              <p className="muted">No related tickets.</p>
            ) : (
              ticketData.tickets.map((t) => (
                <div key={t._id} style={{ marginBottom: '0.35rem' }}>
                  <Link to={`/tickets/${t._id}`}>{t.ticketNumber}: {t.title}</Link> ({t.status})
                </div>
              ))
            )}
            {ticketData.pagination?.totalPages > 1 && (
              <div className="pagination" style={{ marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={ticketLoading || ticketPage <= 1}
                  onClick={() => setTicketPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="muted">
                  Page {ticketData.pagination.currentPage} of {ticketData.pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={ticketLoading || ticketPage >= ticketData.pagination.totalPages}
                  onClick={() => setTicketPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="card-heading">Related Incidents ({incidentData.pagination?.totalRecords || 0})</h3>
            {incidentLoading ? (
              <p className="muted">Loading related incidents...</p>
            ) : incidentData.incidents.length === 0 ? (
              <p className="muted">No related incidents.</p>
            ) : (
              incidentData.incidents.map((inc) => (
                <div key={inc._id} style={{ marginBottom: '0.35rem' }}>
                  <Link to={`/incidents/${inc._id}`}>{inc.incidentNumber}: {inc.title}</Link> ({inc.status})
                </div>
              ))
            )}
            {incidentData.pagination?.totalPages > 1 && (
              <div className="pagination" style={{ marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={incidentLoading || incidentPage <= 1}
                  onClick={() => setIncidentPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="muted">
                  Page {incidentData.pagination.currentPage} of {incidentData.pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={incidentLoading || incidentPage >= incidentData.pagination.totalPages}
                  onClick={() => setIncidentPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="stack-lg">
          {user?.role === 'ADMIN' && asset.status !== 'Retired' && (
            <div className="card form-stack">
              <h3 className="card-heading" style={{ margin: 0 }}>Assignment &amp; Lifecycle (Admin)</h3>
              <div className="form-group">
                <label htmlFor="assignUser">Assignee</label>
                <select id="assignUser" value={assignUserId} onChange={(e) => setAssignUserId(e.target.value)}>
                  <option value="">Select user...</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="assignNotes">Audit Notes</label>
                <input
                  id="assignNotes"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional assignment notes"
                />
              </div>
              <div className="form-actions">
                {asset.assignedTo && (
                  <button type="button" className="btn btn-outline" onClick={() => handleAssignOrTransfer('return')} disabled={busy}>
                    Return to Stock
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleAssignOrTransfer(asset.assignedTo ? 'transfer' : 'assign')}
                  disabled={busy || !assignUserId}
                >
                  {asset.assignedTo ? 'Transfer' : 'Assign'}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => handleStatusChange('Retired')} disabled={busy}>
                  Retire
                </button>
              </div>
            </div>
          )}

          {canMaintain && asset.status !== 'Retired' && (
            <div className="card form-stack">
              <h3 className="card-heading" style={{ margin: 0 }}>Log Maintenance</h3>
              <form onSubmit={handleLogMaintenance} className="form-stack">
                <select
                  value={maintForm.maintenanceType}
                  onChange={(e) => setMaintForm((p) => ({ ...p, maintenanceType: e.target.value }))}
                >
                  <option value="Preventive">Preventive</option>
                  <option value="Corrective">Corrective</option>
                  <option value="Upgrade">Upgrade</option>
                  <option value="Inspection">Inspection</option>
                </select>
                <textarea
                  rows={3}
                  placeholder="Describe maintenance work..."
                  value={maintForm.summary}
                  onChange={(e) => setMaintForm((p) => ({ ...p, summary: e.target.value }))}
                  required
                />
                <label style={{ fontSize: '0.85rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={maintForm.moveToMaintenance}
                    onChange={(e) => setMaintForm((p) => ({ ...p, moveToMaintenance: e.target.checked }))}
                  />
                  Set status to In Maintenance
                </label>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Save Maintenance
                </button>
              </form>
              {asset.status === 'In Maintenance' && (
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={busy}
                  onClick={() => handleStatusChange(asset.assignedTo ? 'Assigned' : 'In Stock')}
                >
                  Complete Maintenance
                </button>
              )}
            </div>
          )}

          <div className="card">
            <h3 className="card-heading">Audit History ({historyData.pagination?.totalRecords || 0})</h3>
            {historyLoading ? (
              <p className="muted">Loading history...</p>
            ) : (
              <ul className="timeline">
                {historyData.history.map((h) => (
                  <li key={h._id} className="timeline-item">
                    <div className="timeline-action">{h.action.replace(/_/g, ' ')}</div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      {h.performedBy?.name} · {formatDateTime(h.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {historyData.pagination?.totalPages > 1 && (
              <div className="pagination" style={{ marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={historyLoading || historyPage <= 1}
                  onClick={() => setHistoryPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="muted">
                  Page {historyData.pagination.currentPage} of {historyData.pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={historyLoading || historyPage >= historyData.pagination.totalPages}
                  onClick={() => setHistoryPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AssetDetailPage;
