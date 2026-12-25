import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useScrollReveal } from '../hooks/useScrollReveal';
import HeroIsometric from '../components/landing/HeroIsometric';
import ProductShowcase from '../components/landing/ProductShowcase';
import '../styles/landing.css';

const CAPABILITY_STRIP = [
  {
    title: 'Role-Based Access',
    desc: 'Employee, Engineer, and Admin permissions enforced on every route.',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
  {
    title: 'SLA Monitoring',
    desc: 'Server-side deadlines with approaching and overdue breach tracking.',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
    ),
  },
  {
    title: 'Activity History',
    desc: 'Chronological audit records for status, priority, and ownership changes.',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
  {
    title: 'Workflow Automation',
    desc: 'Idempotent admin rules for auto-assignment, escalation, and alerts.',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="16 3 21 3 21 8" />
        <line x1="4" y1="20" x2="21" y2="3" />
        <polyline points="21 16 21 21 16 21" />
        <line x1="15" y1="15" x2="21" y2="21" />
      </svg>
    ),
  },
  {
    title: 'Asset Management',
    desc: 'CMDB inventory, transfers, dependency checks, and ticket linkage.',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="3" width="20" height="7" rx="2" />
        <rect x="2" y="14" width="20" height="7" rx="2" />
        <line x1="6" y1="6.5" x2="6.01" y2="6.5" />
        <line x1="6" y1="17.5" x2="6.01" y2="17.5" />
      </svg>
    ),
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Log & Categorize',
    desc: 'Employees submit structured requests across Hardware, Software, Network, or Access with optional CMDB asset linkage.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2L2 7l10 5 10-5-10-5z" />
        <path d="M2 17l10 5 10-5" />
        <path d="M2 12l10 5 10-5" />
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Assign to the Right Engineer',
    desc: 'Administrators triage priority and assign an engineer—or let active workflow automation rules route tickets automatically.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <polyline points="17 11 19 13 23 9" />
      </svg>
    ),
  },
  {
    num: '03',
    title: 'Track Against SLA',
    desc: 'Server-side SLA deadlines monitor approaching and breached targets while notifying engineers and administrators.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 14" />
      </svg>
    ),
  },
  {
    num: '04',
    title: 'Resolve & Record Activity',
    desc: 'Engineers document resolution details, every lifecycle event is preserved in the audit trail, and employees submit ratings.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
];

const SECURITY_ITEMS = [
  {
    title: 'JWT Authentication',
    desc: 'HS256-signed JSON Web Tokens stored in HttpOnly cookies with explicit expiration validation.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
  {
    title: 'Role-Based Access Control',
    desc: 'Backend route middleware and ownership checks isolate Employee, Engineer, and Admin operations.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    title: 'CSRF Protection',
    desc: 'Signed double-submit CSRF tokens required on POST, PUT, PATCH, and DELETE requests with rate limiting.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    title: 'Activity History',
    desc: 'Append-only audit collections record ticket transitions, incident timelines, and CMDB maintenance logs.',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <polyline points="9 12 11 14 15 10" />
      </svg>
    ),
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rolesRef, rolesVisible] = useScrollReveal();
  const [bentoRef, bentoVisible] = useScrollReveal();
  const [workflowRef, workflowVisible] = useScrollReveal();

  const demoDestination = isAuthenticated ? '/dashboard' : '/register';
  const demoLabel = isAuthenticated ? 'Launch Workspace' : 'Open Live Demo';

  return (
    <div className="lp-root">
      {/* 3. Sticky Navigation */}
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#top" className="lp-brand">
            <span className="lp-brand-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="8" height="8" rx="1.5" />
                <rect x="13" y="3" width="8" height="8" rx="1.5" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" />
                <path d="M13 17h8" />
              </svg>
            </span>
            <span>OpsDesk</span>
          </a>

          <nav className="lp-nav-links" aria-label="Primary navigation">
            <a href="#platform" className="lp-nav-link">Platform</a>
            <a href="#roles" className="lp-nav-link">Roles</a>
            <a href="#sla-engine" className="lp-nav-link">SLA Engine</a>
            <a href="#security" className="lp-nav-link">Security</a>
          </nav>

          <div className="lp-nav-actions">
            <Link to={isAuthenticated ? '/dashboard' : '/login'} className="lp-btn lp-btn-ghost">
              {isAuthenticated ? 'Dashboard' : 'Sign In'}
            </Link>
            <Link to={demoDestination} className="lp-btn lp-btn-primary">
              {demoLabel}
            </Link>
          </div>

          <button
            type="button"
            className="lp-mobile-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {mobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>

        <div className={`lp-mobile-menu ${mobileMenuOpen ? 'is-open' : ''}`}>
          <div className="lp-mobile-links">
            <a href="#platform" className="lp-nav-link" onClick={() => setMobileMenuOpen(false)}>Platform</a>
            <a href="#roles" className="lp-nav-link" onClick={() => setMobileMenuOpen(false)}>Roles</a>
            <a href="#sla-engine" className="lp-nav-link" onClick={() => setMobileMenuOpen(false)}>SLA Engine</a>
            <a href="#security" className="lp-nav-link" onClick={() => setMobileMenuOpen(false)}>Security</a>
          </div>
          <div className="lp-mobile-actions">
            <Link to={isAuthenticated ? '/dashboard' : '/login'} className="lp-btn lp-btn-secondary">
              {isAuthenticated ? 'Dashboard' : 'Sign In'}
            </Link>
            <Link to={demoDestination} className="lp-btn lp-btn-primary">
              {demoLabel}
            </Link>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 2. Hero – Premium Isometric Composition */}
        <section className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <div>
              <span className="lp-eyebrow">
                <span className="lp-eyebrow-dot" aria-hidden="true" />
                IT Incident &amp; Service Request Platform
              </span>
              <h1 className="lp-hero-title">
                Resolve IT incidents before they stall your team.
              </h1>
              <p className="lp-hero-subtitle">
                Manage IT requests, coordinate incident response, monitor service levels and
                maintain operational visibility in one connected workspace.
              </p>
              <div className="lp-hero-ctas">
                <Link to={demoDestination} className="lp-btn lp-btn-primary lp-btn-lg">
                  {demoLabel}
                </Link>
                <a href="#platform" className="lp-btn lp-btn-secondary lp-btn-lg">
                  Explore Platform
                </a>
              </div>
              <p className="lp-hero-note">
                Built on MongoDB, Express.js, React, and Node.js with backend-enforced RBAC.
              </p>
            </div>

            <HeroIsometric />
          </div>
        </section>

        {/* 4. Operational Capability Strip */}
        <section className="lp-strip" aria-label="Operational capabilities">
          <div className="lp-container lp-strip-grid">
            {CAPABILITY_STRIP.map((item) => (
              <div key={item.title} className="lp-strip-item">
                <span className="lp-strip-icon">{item.icon}</span>
                <div>
                  <h2 className="lp-strip-title">{item.title}</h2>
                  <p className="lp-strip-desc">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Interactive Role-Based Experience */}
        <section id="roles" className="lp-section">
          <div
            ref={rolesRef}
            className={`lp-container lp-reveal ${rolesVisible ? 'is-visible' : ''}`}
          >
            <div className="lp-section-header">
              <span className="lp-section-kicker">Role-Based Experience</span>
              <h2 className="lp-section-title">
                One platform, scoped to every IT responsibility.
              </h2>
              <p className="lp-section-desc">
                Switch between Employee, Support Engineer, and IT Administrator views to inspect
                how OpsDesk tailors workflows and enforces access boundaries.
              </p>
            </div>

            <ProductShowcase />
          </div>
        </section>

        {/* 6. Core Capabilities – Premium Bento Grid */}
        <section id="platform" className="lp-section-alt">
          <div
            ref={bentoRef}
            className={`lp-container lp-reveal ${bentoVisible ? 'is-visible' : ''}`}
          >
            <div className="lp-section-header">
              <span className="lp-section-kicker">Core Capabilities</span>
              <h2 className="lp-section-title">
                Structured lifecycle, SLA, audit, and RBAC controls.
              </h2>
              <p className="lp-section-desc">
                Every ticket, incident, and CMDB record follows validated state transitions and
                persists chronological audit events in MongoDB.
              </p>
            </div>

            <div className="lp-bento">
              {/* A. Ticket Lifecycle */}
              <article className="lp-bento-card lp-bento-7">
                <div>
                  <div className="lp-bento-head">
                    <h3 className="lp-bento-title">A. Ticket Lifecycle</h3>
                    <span className="lp-bento-iso-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2L2 7l10 5 10-5-10-5z" />
                        <path d="M2 12l10 5 10-5" />
                      </svg>
                    </span>
                  </div>
                  <p className="lp-bento-desc">
                    Enforced status transitions prevent skipping assignment or closing unresolved
                    tickets, while controlled reopening clears stale resolution timestamps.
                  </p>
                </div>
                <div className="lp-lifecycle-flow" aria-label="Ticket lifecycle stages">
                  <span className="lp-stage-node">Open</span>
                  <span className="lp-stage-arrow" aria-hidden="true">-&gt;</span>
                  <span className="lp-stage-node">Assigned</span>
                  <span className="lp-stage-arrow" aria-hidden="true">-&gt;</span>
                  <span className="lp-stage-node is-current">In Progress</span>
                  <span className="lp-stage-arrow" aria-hidden="true">-&gt;</span>
                  <span className="lp-stage-node">Resolved</span>
                  <span className="lp-stage-arrow" aria-hidden="true">-&gt;</span>
                  <span className="lp-stage-node">Closed</span>
                </div>
              </article>

              {/* B. SLA Monitoring */}
              <article id="sla-engine" className="lp-bento-card lp-bento-5">
                <div>
                  <div className="lp-bento-head">
                    <h3 className="lp-bento-title">B. SLA Monitoring</h3>
                    <span className="lp-bento-iso-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <polyline points="12 7 12 12 15 14" />
                      </svg>
                    </span>
                  </div>
                  <p className="lp-bento-desc">
                    Priority-based deadlines with approaching-breach and overdue indicators, paused
                    automatically when tickets resolve.
                  </p>
                </div>
                <div className="lp-sla-bars">
                  <div className="lp-sla-bar-row">
                    <div className="lp-sla-bar-meta">
                      <span>Critical (Overdue Alert)</span>
                      <span className="lp-mono">4h deadline</span>
                    </div>
                    <div className="lp-sla-track">
                      <div className="lp-sla-fill" style={{ width: '88%', backgroundColor: '#DC2626' }} />
                    </div>
                  </div>
                  <div className="lp-sla-bar-row">
                    <div className="lp-sla-bar-meta">
                      <span>High (Approaching)</span>
                      <span className="lp-mono">8h deadline</span>
                    </div>
                    <div className="lp-sla-track">
                      <div className="lp-sla-fill" style={{ width: '64%', backgroundColor: '#D97706' }} />
                    </div>
                  </div>
                  <div className="lp-sla-bar-row">
                    <div className="lp-sla-bar-meta">
                      <span>Medium / Low (On Track)</span>
                      <span className="lp-mono">24h / 48h</span>
                    </div>
                    <div className="lp-sla-track">
                      <div className="lp-sla-fill" style={{ width: '34%', backgroundColor: '#16A34A' }} />
                    </div>
                  </div>
                </div>
              </article>

              {/* C. Activity & Audit Trail */}
              <article className="lp-bento-card lp-bento-5">
                <div>
                  <div className="lp-bento-head">
                    <h3 className="lp-bento-title">C. Activity &amp; Audit Trail</h3>
                    <span className="lp-bento-iso-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                    </span>
                  </div>
                  <p className="lp-bento-desc">
                    Chronological event logging captures every actor, previous value, and new
                    state.
                  </p>
                </div>
                <div className="lp-audit-list">
                  <div className="lp-audit-item">
                    <span className="lp-audit-event">Ticket created (INC-2041)</span>
                    <span className="lp-audit-time">09:12:04</span>
                  </div>
                  <div className="lp-audit-item">
                    <span className="lp-audit-event">Engineer assigned (RK)</span>
                    <span className="lp-audit-time">09:13:22</span>
                  </div>
                  <div className="lp-audit-item">
                    <span className="lp-audit-event">Priority changed (High -&gt; Critical)</span>
                    <span className="lp-audit-time">09:14:09</span>
                  </div>
                  <div className="lp-audit-item">
                    <span className="lp-audit-event">Status updated (In Progress)</span>
                    <span className="lp-audit-time">09:16:45</span>
                  </div>
                  <div className="lp-audit-item">
                    <span className="lp-audit-event">Resolution recorded</span>
                    <span className="lp-audit-time">10:02:18</span>
                  </div>
                </div>
              </article>

              {/* D. Secure Authentication & RBAC */}
              <article className="lp-bento-card lp-bento-7">
                <div>
                  <div className="lp-bento-head">
                    <h3 className="lp-bento-title">D. Secure Authentication &amp; RBAC</h3>
                    <span className="lp-bento-iso-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                  </div>
                  <p className="lp-bento-desc">
                    JWT authentication with HttpOnly cookie sessions, signed CSRF protection, and
                    strict role-based permissions across every API endpoint.
                  </p>
                </div>
                <div className="lp-matrix-wrap">
                  <table className="lp-matrix-table">
                    <thead>
                      <tr>
                        <th>Security / RBAC Control</th>
                        <th>Employee</th>
                        <th>Engineer</th>
                        <th>Admin</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>JWT + HttpOnly cookie &amp; CSRF</td>
                        <td className="lp-matrix-yes">Enforced</td>
                        <td className="lp-matrix-yes">Enforced</td>
                        <td className="lp-matrix-yes">Enforced</td>
                      </tr>
                      <tr>
                        <td>Ticket access &amp; comments</td>
                        <td className="lp-matrix-scoped">Own only</td>
                        <td className="lp-matrix-scoped">Assigned</td>
                        <td className="lp-matrix-yes">All</td>
                      </tr>
                      <tr>
                        <td>Engineer assignment &amp; priority</td>
                        <td className="lp-matrix-no">Denied (403)</td>
                        <td className="lp-matrix-no">Denied (403)</td>
                        <td className="lp-matrix-yes">Allowed</td>
                      </tr>
                      <tr>
                        <td>Workflow rules &amp; CMDB transfers</td>
                        <td className="lp-matrix-no">Denied (403)</td>
                        <td className="lp-matrix-scoped">Maintenance</td>
                        <td className="lp-matrix-yes">Full</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 7. End-to-End Operational Workflow */}
        <section className="lp-section">
          <div
            ref={workflowRef}
            className={`lp-container lp-reveal ${workflowVisible ? 'is-visible' : ''}`}
          >
            <div className="lp-section-header">
              <span className="lp-section-kicker">End-to-End Operational Workflow</span>
              <h2 className="lp-section-title">
                Connected accountability from report to resolution.
              </h2>
              <p className="lp-section-desc">
                Every request moves through a predictable, auditable four-stage flow without manual
                spreadsheet handoffs.
              </p>
            </div>

            <div className="lp-steps-grid">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.num} className="lp-step-card">
                  <div className="lp-step-top">
                    <span className="lp-step-num">{step.num}</span>
                    <span className="lp-step-iso">{step.icon}</span>
                  </div>
                  <h3 className="lp-step-title">{step.title}</h3>
                  <p className="lp-step-desc">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. Security & Architecture Section (#0F172A) */}
        <section id="security" className="lp-security">
          <div className="lp-container">
            <div className="lp-security-header">
              <span className="lp-security-kicker">Security &amp; Architecture</span>
              <h2 className="lp-security-title">
                MERN modular monolith engineered for auditability.
              </h2>
              <p className="lp-security-desc">
                Authentication, role authorization, CSRF validation, and activity persistence are
                enforced at the Express and Mongoose layers.
              </p>
            </div>

            <div className="lp-arch-diagram" aria-label="OpsDesk technical architecture diagram">
              <div className="lp-arch-node">
                <span className="lp-arch-tag">Client Layer</span>
                <h3>React Frontend</h3>
                <p>Vite SPA with React Router, Axios credentialed requests, and role-scoped views.</p>
              </div>
              <div className="lp-arch-link" aria-hidden="true">
                <span>HTTPS / CSRF</span>
                <span>&lt;---&gt;</span>
              </div>
              <div className="lp-arch-node">
                <span className="lp-arch-tag">Application Layer</span>
                <h3>Express &amp; Node.js API</h3>
                <p>JWT middleware, RBAC guards, rate limiting, SLA scheduler, and domain services.</p>
              </div>
              <div className="lp-arch-link" aria-hidden="true">
                <span>Mongoose ODM</span>
                <span>&lt;---&gt;</span>
              </div>
              <div className="lp-arch-node">
                <span className="lp-arch-tag">Persistence Layer</span>
                <h3>MongoDB Database</h3>
                <p>Indexed collections for Tickets, Incidents, CMDB Assets, Workflows, and Audits.</p>
              </div>
            </div>

            <div className="lp-security-grid">
              {SECURITY_ITEMS.map((item) => (
                <div key={item.title} className="lp-security-card">
                  <span className="lp-security-icon">{item.icon}</span>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Final CTA */}
        <section className="lp-cta">
          <div className="lp-container">
            <div className="lp-cta-box">
              <div className="lp-cta-copy">
                <h2 className="lp-cta-title">Bring order to your IT support queue.</h2>
                <p className="lp-cta-desc">
                  Give employees, engineers and administrators a clearer way to manage IT
                  operations.
                </p>
              </div>
              <div className="lp-cta-actions">
                <Link to={demoDestination} className="lp-btn lp-btn-primary lp-btn-lg">
                  Launch Workspace
                </Link>
                <a
                  href="https://github.com/SAIVINAY983/Ops_Desk"
                  target="_blank"
                  rel="noreferrer"
                  className="lp-btn lp-btn-secondary lp-btn-lg"
                >
                  View GitHub
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 10. Corporate Footer (4 Columns) */}
      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div>
              <a href="#top" className="lp-brand">
                <span className="lp-brand-mark" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="8" height="8" rx="1.5" />
                    <rect x="13" y="3" width="8" height="8" rx="1.5" />
                    <rect x="3" y="13" width="8" height="8" rx="1.5" />
                    <path d="M13 17h8" />
                  </svg>
                </span>
                <span>OpsDesk</span>
              </a>
              <p className="lp-footer-about">
                Enterprise IT Incident, Service Request, SLA, and CMDB Management built with the
                MERN stack.
              </p>
            </div>

            <div className="lp-footer-col">
              <h4>Product</h4>
              <ul className="lp-footer-links">
                <li><a href="#platform">Core Capabilities</a></li>
                <li><a href="#sla-engine">SLA Engine</a></li>
                <li><a href="#security">Architecture</a></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h4>Roles</h4>
              <ul className="lp-footer-links">
                <li><a href="#roles">Employee / Requester</a></li>
                <li><a href="#roles">Support Engineer</a></li>
                <li><a href="#roles">IT Administrator</a></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h4>Resources</h4>
              <ul className="lp-footer-links">
                <li><Link to="/login">Sign In</Link></li>
                <li><Link to="/register">Create Account</Link></li>
                <li><Link to="/dashboard">Live Workspace</Link></li>
              </ul>
            </div>

            <div className="lp-footer-col">
              <h4>Project</h4>
              <ul className="lp-footer-links">
                <li>
                  <a
                    href="https://github.com/SAIVINAY983/Ops_Desk"
                    target="_blank"
                    rel="noreferrer"
                  >
                    GitHub Repository
                  </a>
                </li>
                <li><a href="#security">Security Controls</a></li>
              </ul>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <span>&copy; {new Date().getFullYear()} OpsDesk. IT Incident &amp; Service Request Management System.</span>
            <span className="lp-status-pill">
              <span className="lp-status-dot" aria-hidden="true" />
              All Systems Operational
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
