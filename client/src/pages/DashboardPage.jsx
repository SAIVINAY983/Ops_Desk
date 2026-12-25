import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import { getDashboardAnalytics } from '../services/ticketService';
import BarChartCard from '../components/BarChartCard';
import SlaBadge from '../components/SlaBadge';
import StatCard from '../components/StatCard';
import EmptyState from '../components/EmptyState';
import LoadingSkeleton from '../components/LoadingSkeleton';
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
        <div className="page-header">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="muted" style={{ margin: 0 }}>Loading operational metrics...</p>
          </div>
        </div>
        <LoadingSkeleton rows={4} />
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
      {user?.role === 'EMPLOYEE' ? (
        <div className="welcome-banner">
          <div>
            <h1 className="welcome-title">Welcome back, {user?.name}</h1>
            <p className="muted" style={{ margin: 0 }}>
              Submit new IT support requests, track active progress, and verify resolved tickets.
            </p>
          </div>
          <Link to="/tickets/new" className="btn btn-primary">
            + Create Support Request
          </Link>
        </div>
      ) : (
        <div className="page-header">
          <div>
            <h1 className="page-title">
              {user?.role === 'ADMIN' ? 'Operations Control Centre' : 'Engineer Operational Workspace'}
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              Signed in as <strong>{user?.name}</strong> ({user?.role})
            </p>
          </div>
          <div className="badge-group">
            {user?.role === 'ADMIN' && (
              <Link to="/tickets/new" className="btn btn-primary">
                + New Ticket
              </Link>
            )}
            <Link to="/incidents/new" className="btn btn-secondary">
              + Declare Incident
            </Link>
          </div>
        </div>
      )}

      {user?.role === 'ADMIN' && (
        <>
          <div className="card-grid">
            <StatCard label="Total Tickets" value={summary.totalTickets ?? 0} subtitle="All recorded requests" />
            <StatCard label="Open" value={summary.openTickets ?? 0} subtitle="Awaiting triage" />
            <StatCard label="In Progress" value={summary.inProgressTickets ?? 0} subtitle="Active investigation" />
            <StatCard label="Resolved / Closed" value={summary.resolvedTickets ?? 0} subtitle="Completed tickets" />
            <StatCard
              label="Overdue SLA"
              value={summary.overdueTickets ?? 0}
              tone={(summary.overdueTickets ?? 0) > 0 ? 'danger' : 'default'}
              subtitle="Requires immediate attention"
            />
            <StatCard
              label="Avg Resolution Time"
              value={`${summary.avgResolutionHours ?? 0}h`}
              subtitle="Across resolved tickets"
            />
          </div>

          <div className="chart-grid">
            <BarChartCard title="Tickets by Status" items={analytics.byStatus} labelKey="status" />
            <BarChartCard title="Tickets by Priority" items={analytics.byPriority} labelKey="priority" />
            <BarChartCard title="Tickets by Category" items={analytics.byCategory} labelKey="category" />
          </div>

          <div className="card table-card">
            <div className="table-header">
              <h3 className="card-heading" style={{ margin: 0 }}>Engineer Workload</h3>
              <Link to="/tickets">Manage assignments →</Link>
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
                        <div style={{ fontWeight: 600 }}>{eng.name}</div>
                        <small className="muted">{eng.email}</small>
                      </td>
                      <td className="mono">{eng.total}</td>
                      <td className="mono">{eng.active}</td>
                      <td className="mono">{eng.resolved}</td>
                      <td>
                        <span className={`mono ${eng.overdue > 0 ? 'text-danger' : ''}`}>
                          {eng.overdue}
                        </span>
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
            <StatCard label="Assigned Tickets" value={summary.assignedTickets ?? 0} subtitle="Total in your queue" />
            <StatCard label="Pending (Assigned)" value={summary.pendingTickets ?? 0} subtitle="Ready to start" />
            <StatCard label="In Progress" value={summary.inProgressTickets ?? 0} subtitle="Currently investigating" />
            <StatCard label="Resolved / Closed" value={summary.resolvedTickets ?? 0} subtitle="Completed work" />
            <StatCard
              label="Overdue Assigned"
              value={summary.overdueAssignedTickets ?? 0}
              tone={(summary.overdueAssignedTickets ?? 0) > 0 ? 'danger' : 'default'}
              subtitle="Breached SLA target"
            />
          </div>

          <div className="chart-grid">
            <BarChartCard title="Assigned by Status" items={analytics.byStatus} labelKey="status" />
            <BarChartCard title="Assigned by Priority" items={analytics.byPriority} labelKey="priority" />
          </div>

          <RecentTicketsTable
            tickets={analytics.recentTickets}
            title="Action-Oriented Ticket Queue"
            emptyTitle="No assigned tickets right now"
            emptyDesc="Assigned incidents and service requests will appear here."
          />
        </>
      )}

      {user?.role === 'EMPLOYEE' && (
        <>
          <div className="card-grid">
            <StatCard label="My Total Tickets" value={summary.myTotalTickets ?? 0} subtitle="Submitted requests" />
            <StatCard label="Active / Open" value={summary.openTickets ?? 0} subtitle="In triage or progress" />
            <StatCard label="Resolved / Closed" value={summary.resolvedTickets ?? 0} subtitle="Completed requests" />
          </div>

          <RecentTicketsTable
            tickets={analytics.recentTickets}
            title="My Recent Support Requests"
            emptyTitle="You have not submitted any tickets yet"
            emptyDesc="Create a support request to get help from the IT team."
            emptyAction={
              <Link to="/tickets/new" className="btn btn-primary">
                + Create Support Request
              </Link>
            }
          />
        </>
      )}
    </div>
  );
}

function RecentTicketsTable({ tickets = [], title, emptyTitle, emptyDesc, emptyAction }) {
  if (tickets.length === 0) {
    return (
      <EmptyState
        title={emptyTitle || 'No tickets found'}
        description={emptyDesc || 'Tickets will appear here once created.'}
        action={emptyAction}
      />
    );
  }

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
          {tickets.map((t) => (
            <tr key={t._id}>
              <td>
                <Link to={`/tickets/${t._id}`} className="mono" style={{ fontWeight: 600 }}>
                  {t.ticketNumber}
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
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DashboardPage;
