import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { listUsersRequest } from '../services/ticketService';
import {
  createWorkflowRequest,
  listWorkflowsRequest,
  runSlaSweepRequest,
  toggleWorkflowRequest,
} from '../services/workflowService';
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '../utils/formatters';

const TRIGGERS = [
  'ticket.created',
  'ticket.assigned',
  'ticket.priorityChanged',
  'ticket.statusChanged',
  'ticket.slaBreached',
  'incident.created',
  'incident.majorDeclared',
  'incident.slaBreached',
];

function WorkflowsPage() {
  const { showSuccess, showError } = useToast();
  const [rules, setRules] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    trigger: 'ticket.created',
    category: '',
    priority: '',
    actionType: 'CREATE_NOTIFICATION',
    engineerId: '',
    targetPriority: 'High',
    notifTitle: 'Automated Workflow Alert',
    notifMessage: 'A workflow rule matched.',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, engRes] = await Promise.all([
        listWorkflowsRequest(),
        listUsersRequest({ role: 'ENGINEER', isActive: 'true' }),
      ]);
      setRules(rulesRes.data?.rules || []);
      setEngineers(engRes.data?.users || []);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load workflow rules.'));
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 3) {
      showError('Rule name must be at least 3 characters.');
      return;
    }

    let action;
    if (form.actionType === 'ASSIGN_ENGINEER') {
      if (!form.engineerId) {
        showError('Select an engineer for ASSIGN_ENGINEER.');
        return;
      }
      action = { type: 'ASSIGN_ENGINEER', params: { engineerId: form.engineerId } };
    } else if (form.actionType === 'SET_PRIORITY') {
      action = { type: 'SET_PRIORITY', params: { priority: form.targetPriority } };
    } else if (form.actionType === 'ESCALATE_TO_INCIDENT') {
      action = {
        type: 'ESCALATE_TO_INCIDENT',
        params: { classification: 'Incident', impact: 'High', urgency: 'High' },
      };
    } else {
      action = {
        type: 'CREATE_NOTIFICATION',
        params: {
          recipientRole: 'ADMIN',
          title: form.notifTitle.trim(),
          message: form.notifMessage.trim(),
        },
      };
    }

    setBusy(true);
    try {
      await createWorkflowRequest({
        name: form.name.trim(),
        description: form.description.trim(),
        trigger: form.trigger,
        conditions: {
          ...(form.category ? { category: form.category } : {}),
          ...(form.priority ? { priority: form.priority } : {}),
        },
        actions: [action],
      });
      showSuccess('Workflow rule created.');
      setForm((prev) => ({ ...prev, name: '', description: '' }));
      await loadData();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to create workflow rule.'));
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (ruleId) => {
    try {
      await toggleWorkflowRequest(ruleId);
      showSuccess('Rule status updated.');
      await loadData();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to toggle rule.'));
    }
  };

  const handleSlaSweep = async () => {
    setBusy(true);
    try {
      const res = await runSlaSweepRequest();
      const { breachedTickets, breachedIncidents } = res.data?.slaResult || {};
      showSuccess(
        `SLA sweep complete (Tickets: ${breachedTickets ?? 0}, Incidents: ${breachedIncidents ?? 0}).`
      );
      await loadData();
    } catch (err) {
      showError(getErrorMessage(err, 'SLA sweep failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Workflow Automation</h1>
          <p className="muted">Configure event-driven rules, SLA escalations, and notifications.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={handleSlaSweep} disabled={busy}>
          Run SLA &amp; Retry Sweep
        </button>
      </div>

      <div className="card">
        <h3 className="card-heading">Create Automation Rule</h3>
        <form onSubmit={handleCreate} className="form-stack">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="wfName">Rule Name</label>
              <input
                id="wfName"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Escalate Critical Network Tickets"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="wfTrigger">Trigger Event</label>
              <select
                id="wfTrigger"
                value={form.trigger}
                onChange={(e) => setForm((p) => ({ ...p, trigger: e.target.value }))}
              >
                {TRIGGERS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="wfCategory">Condition: Category (optional)</label>
              <select
                id="wfCategory"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="">Any Category</option>
                {TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="wfPriority">Condition: Priority (optional)</label>
              <select
                id="wfPriority"
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
              >
                <option value="">Any Priority</option>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="wfAction">Action</label>
              <select
                id="wfAction"
                value={form.actionType}
                onChange={(e) => setForm((p) => ({ ...p, actionType: e.target.value }))}
              >
                <option value="CREATE_NOTIFICATION">Create Admin Notification</option>
                <option value="ASSIGN_ENGINEER">Assign Engineer</option>
                <option value="SET_PRIORITY">Set Priority</option>
                <option value="ESCALATE_TO_INCIDENT">Escalate to Incident</option>
              </select>
            </div>

            {form.actionType === 'ASSIGN_ENGINEER' && (
              <div className="form-group">
                <label htmlFor="wfEngineer">Target Engineer</label>
                <select
                  id="wfEngineer"
                  value={form.engineerId}
                  onChange={(e) => setForm((p) => ({ ...p, engineerId: e.target.value }))}
                >
                  <option value="">Select engineer...</option>
                  {engineers.map((eng) => (
                    <option key={eng._id} value={eng._id}>{eng.name}</option>
                  ))}
                </select>
              </div>
            )}

            {form.actionType === 'SET_PRIORITY' && (
              <div className="form-group">
                <label htmlFor="wfTargetPrio">New Priority</label>
                <select
                  id="wfTargetPrio"
                  value={form.targetPriority}
                  onChange={(e) => setForm((p) => ({ ...p, targetPriority: e.target.value }))}
                >
                  {TICKET_PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving...' : 'Create Rule'}
            </button>
          </div>
        </form>
      </div>

      <div className="card table-card">
        <div className="table-header">
          <h3 className="card-heading" style={{ margin: 0 }}>Configured Rules ({rules.length})</h3>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Rule</th>
              <th>Trigger</th>
              <th>Status</th>
              <th>Executions</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="muted">Loading rules...</td>
              </tr>
            ) : rules.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">No workflow rules configured yet.</td>
              </tr>
            ) : (
              rules.map((r) => (
                <tr key={r._id}>
                  <td>
                    <Link to={`/workflows/${r._id}`}>
                      <strong>{r.name}</strong>
                    </Link>
                  </td>
                  <td><code>{r.trigger}</code></td>
                  <td>
                    <span className={`badge ${r.isActive ? 'badge-sla-met' : 'badge-sla-overdue'}`}>
                      {r.isActive ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  <td>{r.executionCount ?? 0}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => handleToggle(r._id)}
                    >
                      {r.isActive ? 'Pause' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default WorkflowsPage;
