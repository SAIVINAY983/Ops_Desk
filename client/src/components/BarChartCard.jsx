const BAR_PALETTE = ['#4C8583', '#B96F52', '#568064', '#C18A42', '#20364D', '#C45D55'];

function BarChartCard({ title, items = [], labelKey }) {
  const max = Math.max(1, ...items.map((item) => item.count || 0));

  return (
    <div className="card">
      <h3 className="card-heading">{title}</h3>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0, fontSize: '0.875rem' }}>
          No data recorded yet.
        </p>
      ) : (
        <div className="bar-chart">
          {items.map((item, idx) => {
            const label = item[labelKey];
            const pct = Math.round(((item.count || 0) / max) * 100);
            const barColor = BAR_PALETTE[idx % BAR_PALETTE.length];
            return (
              <div key={label} className="bar-row">
                <div className="bar-meta">
                  <span>{label}</span>
                  <strong className="mono">{item.count}</strong>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                  />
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
