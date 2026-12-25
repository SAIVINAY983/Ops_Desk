import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import { getDashboardAnalytics } from '../services/ticketService';
import BarChartCard from '../components/BarChartCard';
import SlaBadge from '../components/SlaBadge';
import { formatDateTime, getPriorityClass, getStatusClass } from '../utils/formatters';

function DashboardPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getDashboardAnalytics()
      .then((res) => {
        if (active) setAnalytics(res.data);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load dashboard analytics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="stack-lg">
        <h1 className="page-title">Dashboard</h1>
        <p className="muted">Loading real-time analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="stack-lg">
        <h1 className="page-title">Dashboard</h1>
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      </div>
    );
  }

  const summary = analytics?.summary || {};

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {user?.role === 'ADMIN'
              ? 'Operations Overview'
              : user?.role === 'ENGINEER'
              ? 'Engineer Workspace'
              : 'My Support Overview'}
          </h1>
          <p className="muted">
            Signed in as <strong>{user?.name}</strong> ({user?.role})
          </p>
        </div>
        {(user?.role === 'EMPLOYEE' || user?.role === 'ADMIN') && (
          <Link to="/tickets/new" className="btn btn-primary">
            + New Ticket
          </Link>
        )}
      </div>

      {user?.role === 'ADMIN' && (
        <>
          <div className="card-grid">
            <div className="card">
              <div className="card-label">Total Tickets</div>
              <div className="card-value">{summary.totalTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Open</div>
              <div className="card-value">{summary.openTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">In Progress</div>
              <div className="card-value">{summary.inProgressTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Resolved / Closed</div>
              <div className="card-value">{summary.resolvedTickets ?? 0}</div>
            </div>
            <div className="card card-danger">
              <div className="card-label">Overdue SLA</div>
              <div className="card-value">{summary.overdueTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Avg Resolution Time</div>
              <div className="card-value">{summary.avgResolutionHours ?? 0}h</div>
            </div>
          </div>

          <div className="chart-grid">
            <BarChartCard title="Tickets by Status" items={analytics.byStatus} labelKey="status" />
            <BarChartCard title="Tickets by Priority" items={analytics.byPriority} labelKey="priority" />
            <BarChartCard title="Tickets by Category" items={analytics.byCategory} labelKey="category" />
          </div>

          <div className="card table-card">
            <div className="table-header">
              <h3 className="card-heading" style={{ margin: 0 }}>Engineer Workload</h3>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Engineer</th>
                  <th>Total</th>
                  <th>Active</th>
                  <th>Resolved</th>
                  <th>Overdue</th>
                </tr>
              </thead>
              <tbody>
                {(analytics.engineerWorkload || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted">
                      No tickets assigned to engineers yet.
                    </td>
                  </tr>
                ) : (
                  analytics.engineerWorkload.map((eng) => (
                    <tr key={eng.engineerId}>
                      <td>
                        <div>{eng.name}</div>
                        <small className="muted">{eng.email}</small>
                      </td>
                      <td>{eng.total}</td>
                      <td>{eng.active}</td>
                      <td>{eng.resolved}</td>
                      <td>
                        <span className={eng.overdue > 0 ? 'text-danger' : ''}>{eng.overdue}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {user?.role === 'ENGINEER' && (
        <>
          <div className="card-grid">
            <div className="card">
              <div className="card-label">Assigned Tickets</div>
              <div className="card-value">{summary.assignedTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Pending (Assigned)</div>
              <div className="card-value">{summary.pendingTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">In Progress</div>
              <div className="card-value">{summary.inProgressTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Resolved / Closed</div>
              <div className="card-value">{summary.resolvedTickets ?? 0}</div>
            </div>
            <div className="card card-danger">
              <div className="card-label">Overdue Assigned</div>
              <div className="card-value">{summary.overdueAssignedTickets ?? 0}</div>
            </div>
          </div>

          <div className="chart-grid">
            <BarChartCard title="Assigned by Status" items={analytics.byStatus} labelKey="status" />
            <BarChartCard title="Assigned by Priority" items={analytics.byPriority} labelKey="priority" />
          </div>

          <RecentTicketsTable tickets={analytics.recentTickets} title="Recent Assigned Tickets" />
        </>
      )}

      {user?.role === 'EMPLOYEE' && (
        <>
          <div className="card-grid">
            <div className="card">
              <div className="card-label">My Total Tickets</div>
              <div className="card-value">{summary.myTotalTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Active / Open</div>
              <div className="card-value">{summary.openTickets ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Resolved / Closed</div>
              <div className="card-value">{summary.resolvedTickets ?? 0}</div>
            </div>
          </div>

          <RecentTicketsTable tickets={analytics.recentTickets} title="My Recent Tickets" />
        </>
      )}
    </div>
  );
}

function RecentTicketsTable({ tickets = [], title }) {
  return (
    <div className="card table-card">
      <div className="table-header">
        <h3 className="card-heading" style={{ margin: 0 }}>{title}</h3>
        <Link to="/tickets">View all →</Link>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>Ticket</th>
            <th>Title</th>
            <th>Priority</th>
            <th>Status</th>
            <th>SLA</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {tickets.length === 0 ? (
            <tr>
              <td colSpan={6} className="muted">
                No tickets found.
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
                <td>{t.title}</td>
                <td>
                  <span className={getPriorityClass(t.priority)}>{t.priority}</span>
                </td>
                <td>
                  <span className={getStatusClass(t.status)}>{t.status}</span>
                </td>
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
  );
}

export default DashboardPage;
