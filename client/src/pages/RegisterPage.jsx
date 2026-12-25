import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';
import AuthLayout from '../components/auth/AuthLayout';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-\\[\]/~`+=;']/;
const MAX_PASSWORD_BYTES = 72;

function getByteLength(value) {
  return new TextEncoder().encode(value).length;
}

function getPasswordChecks(password) {
  return {
    length: password.length >= 8 && getByteLength(password) <= MAX_PASSWORD_BYTES,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    symbol: SPECIAL_CHAR_REGEX.test(password),
  };
}

function RegisterPreview() {
  return (
    <div className="auth-preview-card" aria-label="OpsDesk workflow preview">
      <div className="auth-preview-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="auth-preview-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="auth-preview-caption">Employee Workflow</span>
        </div>
        <span className="auth-preview-badge">Role: EMPLOYEE</span>
      </div>

      <div className="auth-preview-body">
        <div className="auth-preview-row">
          <div>
            <div className="auth-preview-row-title">01 · Submit Categorized Request</div>
            <div className="auth-preview-row-meta">Hardware, Software, Network, Access, or Other</div>
          </div>
          <span className="auth-pill auth-pill-blue">Open</span>
        </div>

        <div className="auth-preview-row">
          <div>
            <div className="auth-preview-row-title">02 · Track Assignment &amp; SLA</div>
            <div className="auth-preview-row-meta">Follow engineer updates and resolution notes</div>
          </div>
          <span className="auth-pill auth-pill-amber">In Progress</span>
        </div>

        <div className="auth-preview-row">
          <div>
            <div className="auth-preview-row-title">03 · Verify &amp; Rate Resolution</div>
            <div className="auth-preview-row-meta">Submit 1–5 star feedback after resolution</div>
          </div>
          <span className="auth-pill auth-pill-green">Resolved</span>
        </div>
      </div>
    </div>
  );
}

function EyeIcon({ visible }) {
  return visible ? (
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
  );
}

function RegisterPage() {
  const { isAuthenticated, loading, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const passwordChecks = getPasswordChecks(form.password);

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
    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.name = 'Full name must be between 2 and 100 characters.';
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Work email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!form.password) {
      nextErrors.password = 'Password is required.';
    } else if (getByteLength(form.password) > MAX_PASSWORD_BYTES) {
      nextErrors.password = 'Password cannot exceed 72 bytes.';
    } else if (!Object.values(passwordChecks).every(Boolean)) {
      nextErrors.password =
        'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.';
    }

    if (!form.confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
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
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Employee Workspace Onboarding"
      title="Get your IT support workspace started."
      description="Create your account to submit requests, track incidents, and collaborate with your IT support team."
      preview={<RegisterPreview />}
    >
      <div className="auth-panel">
        <div className="auth-panel-header">
          <h2 className="auth-panel-title">Create your account</h2>
          <p className="auth-panel-subtitle">
            Register an employee account to submit and track IT requests.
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
            <label htmlFor="name" className="auth-label">
              Full Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Jane Doe"
              className={`auth-input ${fieldErrors.name ? 'has-error' : ''}`}
              value={form.name}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'reg-name-error' : undefined}
              required
            />
            {fieldErrors.name && (
              <span id="reg-name-error" className="auth-field-error">
                {fieldErrors.name}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="email" className="auth-label">
              Work Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="jane@company.com"
              className={`auth-input ${fieldErrors.email ? 'has-error' : ''}`}
              value={form.email}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
              required
            />
            {fieldErrors.email && (
              <span id="reg-email-error" className="auth-field-error">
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
                autoComplete="new-password"
                placeholder="Create a strong password"
                className={`auth-input auth-input-with-eye ${fieldErrors.password ? 'has-error' : ''}`}
                value={form.password}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby="reg-password-rules"
                required
              />
              <button
                type="button"
                className="auth-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>
            {fieldErrors.password && (
              <span className="auth-field-error">{fieldErrors.password}</span>
            )}

            <div id="reg-password-rules" className="auth-pw-rules" aria-label="Password requirements">
              <span className={`auth-pw-rule ${passwordChecks.length ? 'is-met' : ''}`}>
                <span className="auth-pw-dot" aria-hidden="true" />
                8+ chars (max 72 bytes)
              </span>
              <span className={`auth-pw-rule ${passwordChecks.upper ? 'is-met' : ''}`}>
                <span className="auth-pw-dot" aria-hidden="true" />
                Uppercase letter
              </span>
              <span className={`auth-pw-rule ${passwordChecks.lower ? 'is-met' : ''}`}>
                <span className="auth-pw-dot" aria-hidden="true" />
                Lowercase letter
              </span>
              <span className={`auth-pw-rule ${passwordChecks.number ? 'is-met' : ''}`}>
                <span className="auth-pw-dot" aria-hidden="true" />
                Number (0–9)
              </span>
              <span className={`auth-pw-rule ${passwordChecks.symbol ? 'is-met' : ''}`}>
                <span className="auth-pw-dot" aria-hidden="true" />
                Special character
              </span>
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor="confirmPassword" className="auth-label">
              Confirm Password
            </label>
            <div className="auth-input-wrap">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                className={`auth-input auth-input-with-eye ${fieldErrors.confirmPassword ? 'has-error' : ''}`}
                value={form.confirmPassword}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? 'reg-confirm-error' : undefined}
                required
              />
              <button
                type="button"
                className="auth-eye-btn"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                aria-pressed={showConfirm}
              >
                <EyeIcon visible={showConfirm} />
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <span id="reg-confirm-error" className="auth-field-error">
                {fieldErrors.confirmPassword}
              </span>
            )}
          </div>

          <button type="submit" className="auth-submit-btn" disabled={submitting}>
            {submitting && <span className="auth-spinner" aria-hidden="true" />}
            <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
          </button>
        </form>

        <div className="auth-divider" />

        <p className="auth-switch-row">
          Already have an account?{' '}
          <Link to="/login" className="auth-inline-link">
            Sign in
          </Link>
        </p>

        <div className="auth-security-note">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>Public registration creates standard Employee accounts.</span>
        </div>
      </div>
    </AuthLayout>
  );
}

export default RegisterPage;
