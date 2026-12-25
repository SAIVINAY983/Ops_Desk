import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  dryRunWorkflowRequest,
  getWorkflowDetailRequest,
} from '../services/workflowService';
import { formatDateTime } from '../utils/formatters';

function WorkflowDetailPage() {
  const { id } = useParams();
  const { showError } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [targetType, setTargetType] = useState('Ticket');
  const [targetId, setTargetId] = useState('');
  const [dryRunResult, setDryRunResult] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getWorkflowDetailRequest(id);
      setData(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load workflow rule.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDryRun = async (e) => {
    e.preventDefault();
    if (!targetId.trim()) return;
    try {
      const res = await dryRunWorkflowRequest(id, { targetType, targetId: targetId.trim() });
      setDryRunResult(res.data);
    } catch (err) {
      showError(getErrorMessage(err, 'Dry-run failed.'));
    }
  };

  if (loading) return <p className="muted">Loading rule details...</p>;
  if (!data?.rule) return <p className="muted">Workflow rule not found.</p>;

  const { rule, executions = [] } = data;

  return (
    <div className="stack-lg">
      <div>
        <Link to="/workflows" className="muted" style={{ fontSize: '0.875rem' }}>
          ← Back to Workflows
        </Link>
        <h1 className="page-title" style={{ marginTop: '0.25rem' }}>{rule.name}</h1>
        <p className="muted">Trigger: <code>{rule.trigger}</code> · Executions: {rule.executionCount}</p>
      </div>

      <div className="detail-grid">
        <div className="card table-card">
          <div className="table-header">
            <h3 className="card-heading" style={{ margin: 0 }}>Execution History ({executions.length})</h3>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Target</th>
                <th>Status</th>
                <th>Attempts</th>
                <th>Error / Detail</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {executions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">No executions recorded yet.</td>
                </tr>
              ) : (
                executions.map((ex) => (
                  <tr key={ex._id}>
                    <td>{ex.targetType} ({String(ex.targetId).slice(-6)})</td>
                    <td>
                      <span className={`badge ${ex.status === 'succeeded' ? 'badge-sla-met' : 'badge-sla-overdue'}`}>
                        {ex.status}
                      </span>
                    </td>
                    <td>{ex.attempts}/{ex.maxAttempts}</td>
                    <td className="muted">{ex.lastError || ex.actionsExecuted?.[0]?.detail || '—'}</td>
                    <td className="muted">{formatDateTime(ex.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="card form-stack">
          <h3 className="card-heading" style={{ margin: 0 }}>Dry-Run Condition Tester</h3>
          <form onSubmit={handleDryRun} className="form-stack">
            <div className="form-group">
              <label htmlFor="drType">Target Type</label>
              <select id="drType" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
                <option value="Ticket">Ticket</option>
                <option value="Incident">Incident</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="drId">Target MongoDB ID</label>
              <input
                id="drId"
                placeholder="Paste Ticket or Incident _id"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">Test Rule</button>
          </form>

          {dryRunResult && (
            <div className="comment-item">
              <strong>Result:</strong> {dryRunResult.matched ? 'MATCHED' : 'NO MATCH'}
              {dryRunResult.matched && (
                <div className="muted" style={{ fontSize: '0.85rem' }}>
                  Actions: {dryRunResult.wouldExecuteActions.join(', ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default WorkflowDetailPage;
