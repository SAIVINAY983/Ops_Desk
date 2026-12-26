import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { listMyNotificationsRequest } from '../services/workflowService';

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/tickets': 'Tickets',
  '/tickets/new': 'Create Support Request',
  '/incidents': 'Incidents',
  '/incidents/new': 'Declare Incident',
  '/assets': 'IT Assets & CMDB',
  '/workflows': 'Workflow Automation',
  '/admin/feedback': 'Feedback & Ratings',
  '/notifications': 'Notifications',
  '/admin/users': 'User Directory',
};

function getPageTitle(pathname) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith('/tickets/')) return 'Ticket Details';
  if (pathname.startsWith('/incidents/')) return 'Incident Details';
  if (pathname.startsWith('/assets/')) return 'Asset Details';
  if (pathname.startsWith('/workflows/')) return 'Workflow Details';
  return 'Workspace';
}

function getInitials(name) {
  if (!name) return 'OD';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function NavIcon({ name }) {
  const props = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (name) {
    case 'dashboard':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case 'tickets':
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      );
    case 'incidents':
      return (
        <svg {...props}>
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case 'assets':
      return (
        <svg {...props}>
          <rect x="2" y="3" width="20" height="7" rx="2" />
          <rect x="2" y="14" width="20" height="7" rx="2" />
          <line x1="6" y1="6.5" x2="6.01" y2="6.5" />
          <line x1="6" y1="17.5" x2="6.01" y2="17.5" />
        </svg>
      );
    case 'workflows':
      return (
        <svg {...props}>
          <polyline points="16 3 21 3 21 8" />
          <line x1="4" y1="20" x2="21" y2="3" />
          <polyline points="21 16 21 21 16 21" />
          <line x1="15" y1="15" x2="21" y2="21" />
        </svg>
      );
    case 'feedback':
      return (
        <svg {...props}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'notifications':
      return (
        <svg {...props}>
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case 'users':
      return (
        <svg {...props}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    default:
      return null;
  }
}

function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuToggleRef = useRef(null);

  useEffect(() => {
    if (!sidebarOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        menuToggleRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [sidebarOpen]);

  useEffect(() => {
    let active = true;
    listMyNotificationsRequest()
      .then((res) => {
        if (active) setUnreadCount(res.data?.unreadCount || 0);
      })
      .catch(() => {
        // Non-blocking badge fetch
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const ticketLabel =
    user?.role === 'ADMIN'
      ? 'All Tickets'
      : user?.role === 'ENGINEER'
      ? 'Assigned Tickets'
      : 'My Tickets';

  const sections = [
    {
      label: 'Workspace',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'] },
        { to: '/tickets', label: ticketLabel, icon: 'tickets', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'], end: true },
        { to: '/tickets/new', label: 'Create Ticket', icon: 'plus', roles: ['EMPLOYEE', 'ADMIN'] },
        {
          to: '/notifications',
          label: 'Notifications',
          icon: 'notifications',
          badge: unreadCount > 0 ? unreadCount : null,
          roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'],
        },
      ],
    },
    {
      label: 'Operations',
      items: [
        { to: '/incidents', label: 'Incidents', icon: 'incidents', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'], end: true },
        { to: '/incidents/new', label: 'Declare Incident', icon: 'plus', roles: ['ENGINEER', 'ADMIN'] },
        { to: '/assets', label: user?.role === 'EMPLOYEE' ? 'My Assets' : 'Assets & CMDB', icon: 'assets', roles: ['EMPLOYEE', 'ENGINEER', 'ADMIN'] },
      ],
    },
    {
      label: 'Administration',
      items: [
        { to: '/workflows', label: 'Workflows', icon: 'workflows', roles: ['ADMIN'] },
        { to: '/admin/feedback', label: 'Feedback', icon: 'feedback', roles: ['ADMIN'] },
        { to: '/admin/users', label: 'User Directory', icon: 'users', roles: ['ADMIN'] },
      ],
    },
  ]
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.roles.includes(user?.role)),
    }))
    .filter((section) => section.items.length > 0);

  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-brand-row">
          <div className="sidebar-brand">
            <span className="brand-mark">OD</span>
            <div className="brand-text">
              <div className="brand-title">OpsDesk</div>
              <div className="brand-subtitle">IT Operations</div>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {sidebarCollapsed ? <polyline points="9 18 15 12 9 6" /> : <polyline points="15 18 9 12 15 6" />}
            </svg>
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary Navigation">
          {sections.map((section) => (
            <div key={section.label} className="nav-section">
              <div className="nav-section-label">{section.label}</div>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <span className="nav-icon">
                    <NavIcon name={item.icon} />
                  </span>
                  <span className="nav-label">{item.label}</span>
                  {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="user-avatar" aria-hidden="true">
              {getInitials(user?.name)}
            </span>
            <div className="user-details">
              <div className="user-name">{user?.name}</div>
              <span className={`role-badge role-${user?.role?.toLowerCase()}`}>{user?.role}</span>
            </div>
          </div>
          <button type="button" className="sidebar-logout-btn" onClick={handleLogout} title="Sign Out">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span className="nav-label">Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={menuToggleRef}
              type="button"
              className="menu-toggle"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              aria-expanded={sidebarOpen}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <div className="topbar-breadcrumb">
              <span>OpsDesk</span>
              <span aria-hidden="true">/</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <Link
              to="/notifications"
              className="topbar-icon-btn"
              aria-label={`Notifications (${unreadCount} unread)`}
              title="Notifications"
            >
              <NavIcon name="notifications" />
              {unreadCount > 0 && <span className="topbar-unread-dot">{unreadCount}</span>}
            </Link>

            <div className="topbar-profile">
              <button
                type="button"
                className="topbar-profile-btn"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
              >
                <span className="user-avatar" style={{ width: '26px', height: '26px', fontSize: '0.72rem' }}>
                  {getInitials(user?.name)}
                </span>
                <span className="topbar-profile-name">{user?.name}</span>
              </button>

              {profileMenuOpen && (
                <div className="topbar-profile-menu" role="menu">
                  <div className="topbar-profile-email">
                    <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '2px' }}>{user?.name}</div>
                    <div>{user?.email}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-full"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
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
