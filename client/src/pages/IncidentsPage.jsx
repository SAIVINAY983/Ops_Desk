import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import { listIncidentsRequest } from '../services/incidentService';
import SlaBadge from '../components/SlaBadge';
import { formatDateTime, getPriorityClass, getStatusClass } from '../utils/formatters';

const CLASSIFICATIONS = ['Incident', 'Service Request', 'Problem'];
const INCIDENT_STATUSES = ['Open', 'Investigating', 'Identified', 'Monitoring', 'Resolved', 'Closed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

function IncidentsPage() {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalRecords: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    classification: '',
    status: '',
    priority: '',
    sla: '',
    page: 1,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchIncidents = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await listIncidentsRequest({ ...filters, limit: 10 }, { signal });
      if (signal?.aborted) return;
      setIncidents(res.data?.incidents || []);
      setPagination(res.data?.pagination || { currentPage: 1, totalPages: 1, totalRecords: 0 });
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      setError(getErrorMessage(err, 'Failed to load incidents.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    fetchIncidents(controller.signal);
    return () => controller.abort();
  }, [fetchIncidents]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Incident Management</h1>
          <p className="muted">{pagination.totalRecords} visible incident(s)</p>
        </div>
        {(user?.role === 'ENGINEER' || user?.role === 'ADMIN') && (
          <Link to="/incidents/new" className="btn btn-primary">
            + Declare Incident
          </Link>
        )}
      </div>

      <div className="card filter-bar">
        <input
          type="search"
          placeholder="Search INC # or title..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          value={filters.classification}
          onChange={(e) => updateFilter('classification', e.target.value)}
        >
          <option value="">All Classifications</option>
          {CLASSIFICATIONS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
          <option value="">All Statuses</option>
          {INCIDENT_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={filters.priority} onChange={(e) => updateFilter('priority', e.target.value)}>
          <option value="">All Priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select value={filters.sla} onChange={(e) => updateFilter('sla', e.target.value)}>
          <option value="">All SLA States</option>
          <option value="overdue">Overdue</option>
          <option value="approaching">Approaching (&lt; 1h)</option>
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Incident</th>
              <th>Title</th>
              <th>Type</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Linked Tickets</th>
              <th>SLA</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="muted">Loading incidents...</td>
              </tr>
            ) : incidents.length === 0 ? (
              <tr>
                <td colSpan={8} className="muted">No incidents found.</td>
              </tr>
            ) : (
              incidents.map((inc) => (
                <tr key={inc._id}>
                  <td>
                    <Link to={`/incidents/${inc._id}`}>
                      <strong>{inc.incidentNumber}</strong>
                    </Link>
                    {inc.isMajorIncident && (
                      <div>
                        <span className="badge badge-priority-critical">MAJOR</span>
                      </div>
                    )}
                  </td>
                  <td>
                    <Link to={`/incidents/${inc._id}`} className="row-link">
                      {inc.title}
                    </Link>
                  </td>
                  <td>{inc.classification}</td>
                  <td>
                    <span className={getPriorityClass(inc.priority)}>{inc.priority}</span>
                  </td>
                  <td>
                    <span className={getStatusClass(inc.status)}>{inc.status}</span>
                  </td>
                  <td>{inc.linkedTickets?.length || 0}</td>
                  <td>
                    <SlaBadge sla={inc.sla} />
                  </td>
                  <td className="muted">{formatDateTime(inc.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="pagination">
          <button
            type="button"
            className="btn btn-outline"
            disabled={pagination.currentPage <= 1}
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
          >
            Previous
          </button>
          <span className="muted">
            Page {pagination.currentPage} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-outline"
            disabled={pagination.currentPage >= pagination.totalPages}
            onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default IncidentsPage;
