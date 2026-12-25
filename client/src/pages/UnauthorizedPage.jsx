import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

function UnauthorizedPage() {
  const { user } = useAuth();

  return (
    <div className="auth-wrapper">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div className="status-code">403</div>
        <h1>Access Denied</h1>
        <p className="muted">
          Your current role ({user?.role || 'Guest'}) does not have permission to view this page.
        </p>
        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/dashboard" className="btn btn-primary">
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default UnauthorizedPage;
