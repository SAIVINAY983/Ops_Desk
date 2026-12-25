import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const ticketLabel =
    user?.role === 'ADMIN'
      ? 'All Tickets'
      : user?.role === 'ENGINEER'
      ? 'Assigned Tickets'
      : 'My Tickets';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'] },
    { to: '/tickets', label: ticketLabel, roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'], end: true },
    { to: '/tickets/new', label: 'Create Ticket', roles: ['EMPLOYEE', 'ADMIN'] },
    { to: '/incidents', label: 'Incidents', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'], end: true },
    { to: '/incidents/new', label: 'Declare Incident', roles: ['ENGINEER', 'ADMIN'] },
    { to: '/workflows', label: 'Workflows', roles: ['ADMIN'] },
    { to: '/notifications', label: 'Notifications', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'] },
    { to: '/admin/users', label: 'User Directory', roles: ['ADMIN'] },
  ].filter((item) => item.roles.includes(user?.role));

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">OD</span>
          <div>
            <div className="brand-title">OpsDesk</div>
            <div className="brand-subtitle">IT Service Desk</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary Navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-name">{user?.name}</div>
            <span className={`role-badge role-${user?.role?.toLowerCase()}`}>{user?.role}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-full" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="menu-toggle"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            ☰
          </button>
          <div className="topbar-meta">
            <span className="muted">Signed in as</span>{' '}
            <strong>{user?.email}</strong>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
