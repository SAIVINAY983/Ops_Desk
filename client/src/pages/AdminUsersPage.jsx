import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { listUsersRequest, updateUserRequest } from '../services/ticketService';

function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { showSuccess, showError } = useToast();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listUsersRequest(roleFilter ? { role: roleFilter } : {});
      setUsers(res.data?.users || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (id, role) => {
    try {
      await updateUserRequest(id, { role });
      showSuccess(`User role updated to ${role}.`);
      await loadUsers();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update role.'));
    }
  };

  const handleToggleActive = async (target) => {
    try {
      await updateUserRequest(target._id, { isActive: !target.isActive });
      showSuccess(`User ${!target.isActive ? 'activated' : 'deactivated'}.`);
      await loadUsers();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update user status.'));
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">User &amp; Engineer Directory</h1>
          <p className="muted">Manage roles and account status across OpsDesk.</p>
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} style={{ maxWidth: 180 }}>
          <option value="">All Roles</option>
          <option value="EMPLOYEE">EMPLOYEE</option>
          <option value="ENGINEER">ENGINEER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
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
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <tr key={u._id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => handleRoleChange(u._id, e.target.value)}
                      >
                        <option value="EMPLOYEE">EMPLOYEE</option>
                        <option value="ENGINEER">ENGINEER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? 'badge-sla-met' : 'badge-sla-overdue'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={isSelf}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AdminUsersPage;
