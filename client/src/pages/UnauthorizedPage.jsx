import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

function UnauthorizedPage() {
  const { user } = useAuth();

  return (
    <div className="center-screen" style={{ padding: '24px' }}>
      <div className="card" style={{ maxWidth: 440, width: '100%', textAlign: 'center', padding: '32px' }}>
        <div className="status-code">403</div>
        <h1 className="page-title" style={{ marginTop: '8px' }}>Access Denied</h1>
        <p className="muted" style={{ margin: '8px 0 24px' }}>
          Your current role (<strong>{user?.role || 'Guest'}</strong>) does not have permission to view this page.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}

export default UnauthorizedPage;
