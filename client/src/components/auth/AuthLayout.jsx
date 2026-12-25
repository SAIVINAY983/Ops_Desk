import { Link } from 'react-router-dom';
import '../../styles/auth.css';

export default function AuthLayout({
  eyebrow,
  title,
  description,
  preview,
  children,
}) {
  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="8" height="8" rx="1.5" />
              <rect x="13" y="3" width="8" height="8" rx="1.5" />
              <rect x="3" y="13" width="8" height="8" rx="1.5" />
              <path d="M13 17h8" />
            </svg>
          </span>
          <span>OpsDesk</span>
        </Link>

        <Link to="/" className="auth-back-link">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to Overview</span>
        </Link>
      </header>

      <main className="auth-shell">
        <section className="auth-brand-col" aria-label="OpsDesk overview">
          <span className="auth-eyebrow">
            <span className="auth-eyebrow-dot" aria-hidden="true" />
            {eyebrow}
          </span>

          <h1 className="auth-hero-title">{title}</h1>
          <p className="auth-hero-desc">{description}</p>

          {preview}
        </section>

        <section className="auth-form-col">{children}</section>
      </main>
    </div>
  );
}
