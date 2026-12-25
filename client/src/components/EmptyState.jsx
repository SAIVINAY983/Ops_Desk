function EmptyState({ title, description, action }) {
  return (
    <div className="card empty-state">
      <h3 className="empty-state-title">{title}</h3>
      {description && <p className="empty-state-desc">{description}</p>}
      {action && <div>{action}</div>}
    </div>
  );
}

export default EmptyState;
