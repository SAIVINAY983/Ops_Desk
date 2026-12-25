import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import { listTicketsRequest } from '../services/ticketService';
import SlaBadge from '../components/SlaBadge';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  formatDateTime,
  getPriorityClass,
  getStatusClass,
} from '../utils/formatters';

function TicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalRecords: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    category: '',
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

  const fetchTickets = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await listTicketsRequest({ ...filters, limit: 10 }, { signal });
      if (signal?.aborted) return;
      setTickets(res.data?.tickets || []);
      setPagination(res.data?.pagination || { currentPage: 1, totalPages: 1, totalRecords: 0 });
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      setError(getErrorMessage(err, 'Failed to load tickets.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    fetchTickets(controller.signal);
    return () => controller.abort();
  }, [fetchTickets]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const heading =
    user?.role === 'ADMIN'
      ? 'All Support Tickets'
      : user?.role === 'ENGINEER'
      ? 'Assigned Tickets'
      : 'My Tickets';

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">{heading}</h1>
          <p className="muted">{pagination.totalRecords} matching ticket(s)</p>
        </div>
        {(user?.role === 'EMPLOYEE' || user?.role === 'ADMIN') && (
          <Link to="/tickets/new" className="btn btn-primary">
            + Create Ticket
          </Link>
        )}
      </div>

      <div className="card filter-bar">
        <input
          type="search"
          placeholder="Search by ticket # or title..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
          <option value="">All Statuses</option>
          {TICKET_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select value={filters.priority} onChange={(e) => updateFilter('priority', e.target.value)}>
          <option value="">All Priorities</option>
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select value={filters.category} onChange={(e) => updateFilter('category', e.target.value)}>
          <option value="">All Categories</option>
          {TICKET_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filters.sla} onChange={(e) => updateFilter('sla', e.target.value)}>
          <option value="">All SLA States</option>
          <option value="overdue">Overdue</option>
          <option value="approaching">Approaching (&lt; 2h)</option>
        </select>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="card table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Title</th>
              <th>Category</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Assignee</th>
              <th>SLA</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="muted">
                  Loading tickets...
                </td>
              </tr>
            ) : tickets.length === 0 ? (
              <tr>
                <td colSpan={8} className="muted">
                  No tickets match your current filters.
                </td>
              </tr>
            ) : (
              tickets.map((t) => (
                <tr key={t._id}>
                  <td>
                    <Link to={`/tickets/${t._id}`}>
                      <strong>{t.ticketNumber}</strong>
                    </Link>
                  </td>
                  <td>
                    <Link to={`/tickets/${t._id}`} className="row-link">
                      {t.title}
                    </Link>
                  </td>
                  <td>{t.category}</td>
                  <td>
                    <span className={getPriorityClass(t.priority)}>{t.priority}</span>
                  </td>
                  <td>
                    <span className={getStatusClass(t.status)}>{t.status}</span>
                  </td>
                  <td>{t.assignedTo?.name || <span className="muted">Unassigned</span>}</td>
                  <td>
                    <SlaBadge sla={t.sla} />
                  </td>
                  <td className="muted">{formatDateTime(t.createdAt)}</td>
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

export default TicketsPage;
