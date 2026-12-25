import { useEffect, useState } from 'react';
import { getErrorMessage } from '../services/api';
import { getUsersRequest } from '../services/authService';

function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getUsersRequest()
      .then((res) => {
        if (active) setUsers(res.data?.users || []);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load users.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="stack-lg">
      <div>
        <h1 className="page-title">User Directory</h1>
        <p className="muted">Admin-only view backed by RBAC-protected API (`GET /api/users`).</p>
      </div>

      {loading && <p className="muted">Loading users...</p>}
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="card table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`role-badge role-${u.role.toLowerCase()}`}>{u.role}</span>
                  </td>
                  <td>{u.isActive ? 'Active' : 'Inactive'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AdminUsersPage;
