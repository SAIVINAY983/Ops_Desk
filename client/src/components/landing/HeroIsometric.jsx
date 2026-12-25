import { useEffect, useState } from 'react';

const HERO_TICKETS = [
  {
    id: 'INC-2041',
    title: 'VPN Connection Failure',
    priority: 'Critical',
    priorityTone: 'p1',
    status: 'In Progress',
    assignee: 'RK',
  },
  {
    id: 'OPS-0190',
    title: 'Printer Offline',
    priority: 'High',
    priorityTone: 'warn',
    status: 'Open',
    assignee: 'SV',
  },
  {
    id: 'OPS-0191',
    title: 'New Employee Access Request',
    priority: 'Medium',
    priorityTone: 'ok',
    status: 'Resolved',
    assignee: 'AM',
  },
];

function formatCountdown(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function getToneClass(tone) {
  if (tone === 'p1') return 'lp-pill lp-pill-p1';
  if (tone === 'warn') return 'lp-pill lp-pill-warn';
  if (tone === 'ok') return 'lp-pill lp-pill-ok';
  return 'lp-pill lp-pill-neutral';
}

export default function HeroIsometric() {
  const [filter, setFilter] = useState('ALL');
  const [slaSeconds, setSlaSeconds] = useState(4492); // 01:14:52 illustrative countdown

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      setSlaSeconds((prev) => (prev > 1 ? prev - 1 : 4492));
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const visibleTickets = HERO_TICKETS.filter((item) => {
    if (filter === 'ACTIVE') return item.status !== 'Resolved';
    if (filter === 'CRITICAL') return item.priority === 'Critical' || item.priority === 'High';
    return true;
  });

  return (
    <div className="lp-iso-stage" aria-label="Product Preview: Isometric OpsDesk Workspace">
      {/* Subtle isometric grid backdrop & connector lines */}
      <svg
        className="lp-iso-connectors"
        viewBox="0 0 640 480"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M90 120 L210 170 M545 105 L445 160 M115 375 L235 315 M530 370 L425 315"
          stroke="#CBD5E1"
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />
        <circle cx="90" cy="120" r="3.5" fill="#1D4ED8" />
        <circle cx="545" cy="105" r="3.5" fill="#1D4ED8" />
        <circle cx="115" cy="375" r="3.5" fill="#16A34A" />
        <circle cx="530" cy="370" r="3.5" fill="#D97706" />
      </svg>

      {/* Top-Left Floating Panel: Incident Status */}
      <div className="lp-iso-float lp-iso-float-tl">
        <div className="lp-iso-float-head">
          <span className="lp-iso-float-label">Incident Status</span>
          <span className="lp-pill lp-pill-p1">Major</span>
        </div>
        <div className="lp-iso-float-title lp-mono">INC-2041</div>
        <div className="lp-iso-float-meta">Commander: RK · Root Cause Active</div>
      </div>

      {/* Top-Right Floating Panel: SLA Monitoring */}
      <div className="lp-iso-float lp-iso-float-tr">
        <div className="lp-iso-float-head">
          <span className="lp-iso-float-label">SLA Monitor</span>
          <span className="lp-sla-timer">{formatCountdown(slaSeconds)}</span>
        </div>
        <div className="lp-iso-sla-bar">
          <div className="lp-iso-sla-fill" />
        </div>
        <div className="lp-iso-float-meta">Critical 4h Target · 1 Approaching</div>
      </div>

      {/* Central Perspective OpsDesk Dashboard + Floating Ticket Queue */}
      <div className="lp-iso-board">
        <div className="lp-preview-bar">
          <div className="lp-preview-title-group">
            <span className="lp-preview-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="lp-preview-caption">OpsDesk Workspace</span>
          </div>
          <span className="lp-preview-badge">Product Preview · Illustrative Data</span>
        </div>

        <div className="lp-queue-toolbar">
          <div className="lp-filter-group" role="group" aria-label="Filter sample ticket queue">
            <button
              type="button"
              className={`lp-filter-chip ${filter === 'ALL' ? 'is-active' : ''}`}
              onClick={() => setFilter('ALL')}
            >
              All ({HERO_TICKETS.length})
            </button>
            <button
              type="button"
              className={`lp-filter-chip ${filter === 'ACTIVE' ? 'is-active' : ''}`}
              onClick={() => setFilter('ACTIVE')}
            >
              Open &amp; Active
            </button>
            <button
              type="button"
              className={`lp-filter-chip ${filter === 'CRITICAL' ? 'is-active' : ''}`}
              onClick={() => setFilter('CRITICAL')}
            >
              Critical / High
            </button>
          </div>
          <span className="lp-queue-meta">Role-Scoped Queue</span>
        </div>

        <div className="lp-queue-list">
          {visibleTickets.map((ticket) => (
            <div key={ticket.id} className="lp-queue-row">
              <span className="lp-ticket-id">{ticket.id}</span>
              <div className="lp-ticket-main">
                <p className="lp-ticket-subject">{ticket.title}</p>
                <div className="lp-ticket-sub">
                  <span>Status: {ticket.status}</span>
                </div>
              </div>
              <div className="lp-queue-right">
                <span className={getToneClass(ticket.priorityTone)}>
                  {ticket.priority}
                </span>
                <span className="lp-avatar" title={`Assignee ${ticket.assignee}`}>
                  {ticket.assignee}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom-Left Floating Panel: Asset Management (CMDB) */}
      <div className="lp-iso-float lp-iso-float-bl">
        <div className="lp-iso-float-head">
          <span className="lp-iso-float-label">CMDB Asset</span>
          <span className="lp-pill lp-pill-warn">Maintenance</span>
        </div>
        <div className="lp-iso-float-title lp-mono">AST-0142 · VPN Gateway</div>
        <div className="lp-iso-float-meta">Linked to INC-2041 · Dependency Checked</div>
      </div>

      {/* Bottom-Right Floating Panel: Activity Audit */}
      <div className="lp-iso-float lp-iso-float-br">
        <div className="lp-iso-float-head">
          <span className="lp-iso-float-label">Audit Event</span>
          <span className="lp-pill lp-pill-ok">Recorded</span>
        </div>
        <div className="lp-iso-float-title">OPS-0191 Marked Resolved</div>
        <div className="lp-iso-float-meta lp-mono">14:22:08 UTC · Actor: AM</div>
      </div>
    </div>
  );
}
