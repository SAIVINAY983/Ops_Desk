import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { createTicketRequest } from '../services/ticketService';
import {
  SLA_HOURS_BY_PRIORITY,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
} from '../utils/formatters';

function CreateTicketPage() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [form, setForm] = useState({
    title: '',
    category: 'Hardware',
    priority: 'Medium',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
      const res = await createTicketRequest({
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        description: form.description.trim(),
      });
      const created = res.data?.ticket;
      showSuccess(`Ticket ${created?.ticketNumber || ''} created.`);
      navigate(`/tickets/${created?._id}`);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to create ticket.');
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stack-lg">
      <div>
        <h1 className="page-title">Create Support Ticket</h1>
        <p className="muted">Report an IT incident or service request.</p>
      </div>

      <div className="card" style={{ maxWidth: 680 }}>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <div className="form-group">
            <label htmlFor="title">Subject / Title</label>
            <input
              id="title"
              name="title"
              type="text"
              placeholder="e.g., Cannot connect to corporate VPN"
              value={form.title}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="category">Category</label>
              <select id="category" name="category" value={form.category} onChange={handleChange}>
                {TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="priority">
                Priority (SLA: {SLA_HOURS_BY_PRIORITY[form.priority]}h)
              </label>
              <select id="priority" name="priority" value={form.priority} onChange={handleChange}>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">Detailed Description</label>
            <textarea
              id="description"
              name="description"
              rows={5}
              placeholder="Describe the issue, error messages, and steps to reproduce..."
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
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTicketPage;
