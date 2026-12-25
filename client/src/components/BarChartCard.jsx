function BarChartCard({ title, items = [], labelKey }) {
  const max = Math.max(1, ...items.map((item) => item.count || 0));

  return (
    <div className="card">
      <h3 className="card-heading">{title}</h3>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          No data available yet.
        </p>
      ) : (
        <div className="bar-chart">
          {items.map((item) => {
            const label = item[labelKey];
            const pct = Math.round(((item.count || 0) / max) * 100);
            return (
              <div key={label} className="bar-row">
                <div className="bar-meta">
                  <span>{label}</span>
                  <strong>{item.count}</strong>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default BarChartCard;
