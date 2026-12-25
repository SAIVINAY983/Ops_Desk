function StatCard({ label, value, subtitle, tone = 'default', icon }) {
  const isDanger = tone === 'danger';

  return (
    <div className={`card stat-card ${isDanger ? 'card-danger' : ''}`}>
      <div className="stat-card-top">
        <span className="card-label">{label}</span>
        {icon && <span className="stat-card-icon" aria-hidden="true">{icon}</span>}
      </div>
      <div className="card-value">{value}</div>
      {subtitle && <div className="muted" style={{ fontSize: '0.78rem' }}>{subtitle}</div>}
    </div>
  );
}

export default StatCard;
