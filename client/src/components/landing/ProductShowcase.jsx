import { useState } from 'react';

const ROLE_EXPERIENCES = [
  {
    id: 'employee',
    label: 'Employee / Requester',
    badge: 'ROLE: EMPLOYEE',
    heading: 'Create IT requests and track every update transparently',
    summary:
      'Employees submit categorized support tickets, follow status transitions from submission to resolution, review engineer notes, and submit feedback.',
    capabilities: [
      'Create IT request across Hardware, Software, Network, Access, or Other',
      'Track ticket status across Open, Assigned, In Progress, Resolved, and Closed',
      'View resolution notes and add follow-up comments',
      'Submit 1–5 star feedback once a ticket is resolved',
    ],
    previewTitle: 'Employee Portal · Illustrative Preview',
    previewTag: 'Own Tickets Only',
    cards: [
      {
        label: 'Create IT Request',
        title: 'OPS-0191 · New Employee Access Request',
        meta: 'Category: Access · Priority: Medium · Submitted via Employee Portal',
        pill: 'Resolved',
        pillTone: 'ok',
      },
      {
        label: 'Track Ticket Status',
        title: 'OPS-0190 · Printer Offline (3rd Floor East)',
        meta: 'Category: Hardware · Status: Open · Awaiting Engineer Assignment',
        pill: 'Open',
        pillTone: 'neutral',
      },
      {
        label: 'View Resolution & Submit Feedback',
        title: 'Resolution Verified · 5 / 5 Stars Submitted',
        meta: 'Feedback stored immutably on resolved ticket OPS-0191',
        pill: 'Feedback Saved',
        pillTone: 'ok',
      },
    ],
  },
  {
    id: 'engineer',
    label: 'Support Engineer',
    badge: 'ROLE: ENGINEER',
    heading: 'Manage assigned tickets and investigate incidents with SLA clarity',
    summary:
      'Engineers work a focused queue of assigned tickets and incidents, update lifecycle states, log CMDB maintenance records, and stay ahead of SLA deadlines.',
    capabilities: [
      'View assigned tickets and incidents scoped to the engineer',
      'Conduct incident investigation with root cause and corrective actions',
      'Update ticket status from Assigned to In Progress and Resolved',
      'Monitor SLA visibility with approaching-deadline alerts',
    ],
    previewTitle: 'Engineer Workspace · Illustrative Preview',
    previewTag: 'Assigned Queue',
    cards: [
      {
        label: 'Assigned Tickets & SLA Visibility',
        title: 'INC-2041 · VPN Connection Failure',
        meta: 'Priority: Critical · SLA Target: 4h · Assigned to RK',
        pill: 'In Progress',
        pillTone: 'p1',
      },
      {
        label: 'Incident Investigation',
        title: 'Root Cause & Corrective Action Draft',
        meta: 'Linked Ticket: INC-2041 · Linked Asset: AST-0142 (VPN Gateway)',
        pill: 'Investigating',
        pillTone: 'warn',
      },
      {
        label: 'Status Updates & Resolution',
        title: 'Transition: In Progress -> Resolved',
        meta: 'Resolution details required before closing · SLA timer stops on resolve',
        pill: 'Lifecycle Guard',
        pillTone: 'ok',
      },
    ],
  },
  {
    id: 'admin',
    label: 'IT Administrator',
    badge: 'ROLE: ADMIN',
    heading: 'Oversee queues, assignments, workflows, and feedback analytics',
    summary:
      'Administrators have full operational control across all tickets, engineer assignments, major incidents, idempotent workflow rules, and satisfaction metrics.',
    capabilities: [
      'Full ticket overview with category, priority, status, and SLA filters',
      'Assign and reassign engineers and adjust ticket priorities',
      'Monitor incidents, declare major incidents, and assign commanders',
      'Configure workflow automation rules and inspect feedback analytics',
    ],
    previewTitle: 'IT Admin Console · Illustrative Preview',
    previewTag: 'Full Access',
    cards: [
      {
        label: 'Ticket Overview & Assignment Management',
        title: 'Triage Queue · Assign OPS-0190 -> Engineer SV',
        meta: 'Admin-only assignment & priority control with automatic SLA recalculation',
        pill: 'Admin Control',
        pillTone: 'neutral',
      },
      {
        label: 'Incident Monitoring & Workflow Automation',
        title: 'Rule: Escalate Critical Network Incidents',
        meta: 'Trigger: Ticket Created · Idempotent execution history persisted in MongoDB',
        pill: 'Active Rule',
        pillTone: 'ok',
      },
      {
        label: 'Feedback Analytics',
        title: 'Employee Rating Distribution & Comment Log',
        meta: 'Filterable by rating (1–5 stars), date range, and ticket reference',
        pill: 'Analytics Ready',
        pillTone: 'ok',
      },
    ],
  },
];

function getPillClass(tone) {
  if (tone === 'p1') return 'lp-pill lp-pill-p1';
  if (tone === 'warn') return 'lp-pill lp-pill-warn';
  if (tone === 'ok') return 'lp-pill lp-pill-ok';
  return 'lp-pill lp-pill-neutral';
}

export default function ProductShowcase() {
  const [activeId, setActiveId] = useState('employee');
  const activeRole =
    ROLE_EXPERIENCES.find((role) => role.id === activeId) || ROLE_EXPERIENCES[0];

  return (
    <div>
      <div className="lp-role-tabs" role="tablist" aria-label="OpsDesk role views">
        {ROLE_EXPERIENCES.map((role) => {
          const isActive = role.id === activeRole.id;
          return (
            <button
              key={role.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`lp-role-tab ${isActive ? 'is-active' : ''}`}
              onClick={() => setActiveId(role.id)}
            >
              {role.label}
            </button>
          );
        })}
      </div>

      <div key={activeRole.id} className="lp-role-panel" role="tabpanel" aria-label={activeRole.label}>
        <div>
          <span className="lp-role-badge">{activeRole.badge}</span>
          <h3 className="lp-role-heading">{activeRole.heading}</h3>
          <p className="lp-role-summary">{activeRole.summary}</p>
          <ul className="lp-check-list">
            {activeRole.capabilities.map((item) => (
              <li key={item}>
                <svg
                  className="lp-check-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lp-role-mockup">
          <div className="lp-mockup-header">
            <h4 className="lp-mockup-title">{activeRole.previewTitle}</h4>
            <span className="lp-preview-badge">{activeRole.previewTag}</span>
          </div>

          {activeRole.cards.map((card) => (
            <div key={card.title} className="lp-mockup-card">
              <div className="lp-mockup-row">
                <div>
                  <div className="lp-mockup-label">{card.label}</div>
                  <div className="lp-mockup-value">{card.title}</div>
                </div>
                <span className={getPillClass(card.pillTone)}>{card.pill}</span>
              </div>
              <div className="lp-mockup-sub">{card.meta}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
