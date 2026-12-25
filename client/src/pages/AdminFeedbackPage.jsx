import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BarChartCard from '../components/BarChartCard';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  getFeedbackAnalyticsRequest,
  listFeedbackRequest,
} from '../services/feedbackService';
import { formatDateTime } from '../utils/formatters';

function AdminFeedbackPage() {
  const { showError } = useToast();
  const [analytics, setAnalytics] = useState(null);
  const [feedbackList, setFeedbackList] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalRecords: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    rating: '',
    startDate: '',
    endDate: '',
    page: 1,
  });

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await getFeedbackAnalyticsRequest();
      setAnalytics(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load feedback analytics.'));
    }
  }, [showError]);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listFeedbackRequest({ ...filters, limit: 10 });
      setFeedbackList(res.data?.feedback || []);
      setPagination(res.data?.pagination || { currentPage: 1, totalPages: 1, totalRecords: 0 });
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load feedback list.'));
    } finally {
      setLoading(false);
    }
  }, [filters, showError]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const chartItems = (analytics?.distribution || []).map((d) => ({
    label: `${d.rating} ★`,
    count: d.count,
  }));

  return (
    <div className="stack-lg">
      <div>
        <h1 className="page-title">Service Feedback &amp; Ratings</h1>
        <p className="muted">Employee satisfaction metrics across resolved and closed tickets.</p>
      </div>

      <div className="card-grid">
        <div className="card">
          <div className="card-label">Average Rating</div>
          <div className="card-value">{analytics?.averageRating ?? 0} / 5 ★</div>
        </div>
        <div className="card">
          <div className="card-label">Total Responses</div>
          <div className="card-value">{analytics?.totalResponses ?? 0}</div>
        </div>
      </div>

      <BarChartCard title="Rating Distribution" items={chartItems} labelKey="label" />

      <div className="card filter-bar filter-bar-3">
        <select
          aria-label="Filter by rating"
          value={filters.rating}
          onChange={(e) => updateFilter('rating', e.target.value)}
        >
          <option value="">All Ratings</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={r}>{r} ★</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Start Date"
          value={filters.startDate}
          onChange={(e) => updateFilter('startDate', e.target.value)}
        />
        <input
          type="date"
          aria-label="End Date"
          value={filters.endDate}
          onChange={(e) => updateFilter('endDate', e.target.value)}
        />
      </div>

      <div className="card table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Employee</th>
              <th>Rating</th>
              <th>Comment</th>
              <th>Submitted</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="muted">Loading feedback...</td>
              </tr>
            ) : feedbackList.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">No feedback matches your filters.</td>
              </tr>
            ) : (
              feedbackList.map((f) => (
                <tr key={f._id}>
                  <td>
                    <Link to={`/tickets/${f.ticket?._id}`}>
                      <strong>{f.ticket?.ticketNumber}</strong>
                    </Link>
                  </td>
                  <td>
                    <div>{f.submittedBy?.name}</div>
                    <small className="muted">{f.submittedBy?.email}</small>
                  </td>
                  <td><strong>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</strong> ({f.rating}/5)</td>
                  <td>{f.comment || <span className="muted">—</span>}</td>
                  <td className="muted">{formatDateTime(f.createdAt)}</td>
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

export default AdminFeedbackPage;
