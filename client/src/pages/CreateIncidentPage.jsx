import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { createIncidentRequest } from '../services/incidentService';

const MATRIX = {
  High: { High: 'Critical', Medium: 'High', Low: 'Medium' },
  Medium: { High: 'High', Medium: 'Medium', Low: 'Low' },
  Low: { High: 'Medium', Medium: 'Low', Low: 'Low' },
};

const INCIDENT_SLA_HOURS = { Critical: 2, High: 4, Medium: 12, Low: 24 };

function CreateIncidentPage() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [form, setForm] = useState({
    title: '',
    classification: 'Incident',
    impact: 'Medium',
    urgency: 'Medium',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const computedPriority = MATRIX[form.impact]?.[form.urgency] || 'Medium';

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createIncidentRequest({
        title: form.title.trim(),
        classification: form.classification,
        impact: form.impact,
        urgency: form.urgency,
        description: form.description.trim(),
      });
      const created = res.data?.incident;
      showSuccess(`Incident ${created?.incidentNumber || ''} created (${created?.priority}).`);
      navigate(`/incidents/${created?._id}`);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to create incident.');
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stack-lg">
      <div>
        <h1 className="page-title">Declare Incident</h1>
        <p className="muted">Priority and SLA target are calculated automatically from Impact × Urgency.</p>
      </div>

      <div className="card" style={{ maxWidth: 680 }}>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <div className="form-group">
            <label htmlFor="title">Incident Title</label>
            <input
              id="title"
              name="title"
              type="text"
              placeholder="e.g., Auth Gateway 504 Timeouts"
              value={form.title}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="classification">Classification</label>
              <select
                id="classification"
                name="classification"
                value={form.classification}
                onChange={handleChange}
              >
                <option value="Incident">Incident</option>
                <option value="Service Request">Service Request</option>
                <option value="Problem">Problem</option>
              </select>
            </div>

            <div className="form-group">
              <label>Calculated Priority &amp; SLA</label>
              <div style={{ padding: '0.55rem 0', fontWeight: 600 }}>
                {computedPriority} ({INCIDENT_SLA_HOURS[computedPriority]}h SLA)
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="impact">Impact</label>
              <select id="impact" name="impact" value={form.impact} onChange={handleChange}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="urgency">Urgency</label>
              <select id="urgency" name="urgency" value={form.urgency} onChange={handleChange}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              rows={5}
              placeholder="Describe scope, affected services, and symptoms..."
              value={form.description}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateIncidentPage;
