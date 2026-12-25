function LoadingSkeleton({ rows = 3 }) {
  return (
    <div className="card stack-lg" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="skeleton-line" style={{ width: idx % 2 === 0 ? '42%' : '58%' }} />
          <div className="skeleton-line" style={{ width: '88%', height: '10px' }} />
        </div>
      ))}
    </div>
  );
}

export default LoadingSkeleton;
