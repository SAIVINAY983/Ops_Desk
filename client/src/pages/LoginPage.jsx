import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import AuthLayout from '../components/auth/AuthLayout';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEMO_ENABLED = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

const DEMO_ACCOUNTS = [
  {
    key: 'employee',
    label: 'Employee Demo',
    email: import.meta.env.VITE_DEMO_EMPLOYEE_EMAIL || '',
    password: import.meta.env.VITE_DEMO_EMPLOYEE_PASSWORD || '',
  },
  {
    key: 'engineer',
    label: 'Engineer Demo',
    email: import.meta.env.VITE_DEMO_ENGINEER_EMAIL || '',
    password: import.meta.env.VITE_DEMO_ENGINEER_PASSWORD || '',
  },
  {
    key: 'admin',
    label: 'Admin Demo',
    email: import.meta.env.VITE_DEMO_ADMIN_EMAIL || '',
    password: import.meta.env.VITE_DEMO_ADMIN_PASSWORD || '',
  },
].filter((item) => item.email && item.password);

function LoginPreview() {
  return (
    <div className="auth-preview-card" aria-label="Illustrative OpsDesk workspace preview">
      <div className="auth-preview-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="auth-preview-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="auth-preview-caption">Workspace Preview</span>
        </div>
        <span className="auth-preview-badge">Illustrative Data</span>
      </div>

      <div className="auth-preview-body">
        <div className="auth-preview-row">
          <div>
            <div className="auth-preview-row-title">
              <span className="auth-mono">INC-2041</span> · VPN Connection Failure
            </div>
            <div className="auth-preview-row-meta">Incident Monitoring · Assigned to RK</div>
          </div>
          <span className="auth-pill auth-pill-red">Critical</span>
        </div>

        <div className="auth-preview-row">
          <div>
            <div className="auth-preview-row-title">
              <span className="auth-mono">SLA</span> · Priority Deadline Tracking
            </div>
            <div className="auth-preview-row-meta">4h Critical · 8h High · 24h Medium</div>
          </div>
          <span className="auth-pill auth-pill-amber">Active SLA</span>
        </div>

        <div className="auth-preview-row">
          <div>
            <div className="auth-preview-row-title">
              <span className="auth-mono">OPS-0191</span> · New Employee Access Request
            </div>
            <div className="auth-preview-row-meta">Activity Trail &amp; Resolution Recorded</div>
          </div>
          <span className="auth-pill auth-pill-green">Resolved</span>
        </div>
      </div>
    </div>
  );
}

function LoginPage() {
  const { isAuthenticated, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (error) {
      setError('');
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedEmail = form.email.trim();
    if (!trimmedEmail) {
      nextErrors.email = 'Work email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!form.password) {
      nextErrors.password = 'Password is required.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSelectDemo = (account) => {
    setForm({ email: account.email, password: account.password });
    setFieldErrors({});
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="IT Incident & Service Management"
      title="Your IT operations, under control."
      description="Sign in to access role-scoped ticket queues, coordinate incident response, monitor SLA deadlines, and review full activity history."
      preview={<LoginPreview />}
    >
      <div className="auth-panel">
        <div className="auth-panel-header">
          <h2 className="auth-panel-title">Welcome back</h2>
          <p className="auth-panel-subtitle">
            Sign in with your OpsDesk account credentials.
          </p>
        </div>

        {error && (
          <div className="auth-alert-error" role="alert">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="email" className="auth-label">
              Work Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              className={`auth-input ${fieldErrors.email ? 'has-error' : ''}`}
              value={form.email}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              required
            />
            {fieldErrors.email && (
              <span id="login-email-error" className="auth-field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="password" className="auth-label">
              Password
            </label>
            <div className="auth-input-wrap">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                className={`auth-input auth-input-with-eye ${fieldErrors.password ? 'has-error' : ''}`}
                value={form.password}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                required
              />
              <button
                type="button"
                className="auth-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <span id="login-password-error" className="auth-field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <button type="submit" className="auth-submit-btn" disabled={submitting}>
            {submitting && <span className="auth-spinner" aria-hidden="true" />}
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        {DEMO_ENABLED && DEMO_ACCOUNTS.length > 0 && (
          <div className="auth-demo-box" aria-label="Recruiter demo login options">
            <div className="auth-demo-head">
              <span className="auth-demo-title">Recruiter Demo Access</span>
              <span className="auth-demo-tag">Isolated Demo DB</span>
            </div>
            <p className="auth-demo-desc">
              Click a role to populate demo credentials, then click Sign In.
            </p>
            <div className="auth-demo-grid">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.key}
                  type="button"
                  className="auth-demo-btn"
                  onClick={() => handleSelectDemo(account)}
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="auth-divider" />

        <p className="auth-switch-row">
          New employee?{' '}
          <Link to="/register" className="auth-inline-link">
            Create an employee account
          </Link>
        </p>

        <div className="auth-security-note">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>Protected access with secure authentication.</span>
        </div>
      </div>
    </AuthLayout>
  );
}

export default LoginPage;
