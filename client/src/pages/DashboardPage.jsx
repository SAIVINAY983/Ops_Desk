import { useAuth } from '../hooks/useAuth';

function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="stack-lg">
      <div>
        <h1 className="page-title">Welcome, {user?.name}</h1>
        <p className="muted">
          Authenticated session active with <strong>{user?.role}</strong> permissions.
        </p>
      </div>

      <div className="card-grid">
        <div className="card">
          <div className="card-label">Account Role</div>
          <div className="card-value">{user?.role}</div>
        </div>
        <div className="card">
          <div className="card-label">Account Status</div>
          <div className="card-value">{user?.isActive ? 'Active' : 'Inactive'}</div>
        </div>
        <div className="card">
          <div className="card-label">Session Persistence</div>
          <div className="card-value">HttpOnly JWT Cookie</div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
