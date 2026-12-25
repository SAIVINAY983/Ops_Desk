import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  addCommentRequest,
  assignTicketRequest,
  getTicketDetailRequest,
  listUsersRequest,
  updateTicketRequest,
  updateTicketStatusRequest,
} from '../services/ticketService';
import {
  getFeedbackByTicketRequest,
  submitFeedbackRequest,
} from '../services/feedbackService';
import SlaBadge from '../components/SlaBadge';
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  formatDateTime,
  getPriorityClass,
  getStatusClass,
} from '../utils/formatters';

function TicketDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [detail, setDetail] = useState(null);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState('Open');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [commentText, setCommentText] = useState('');
  const [busy, setBusy] = useState(false);

  const [feedback, setFeedback] = useState(null);
  const [rating, setRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getTicketDetailRequest(id);
      const data = res.data;
      setDetail(data);
      setAssigneeId(data.ticket?.assignedTo?._id || '');
      setPriority(data.ticket?.priority || 'Medium');
      setStatus(data.ticket?.status || 'Open');
      setResolutionNotes(data.ticket?.resolutionNotes || '');
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load ticket details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    const ticketStatus = detail?.ticket?.status;
    if (!['Resolved', 'Closed'].includes(ticketStatus)) return;
    if (user?.role !== 'EMPLOYEE' && user?.role !== 'ADMIN') return;

    getFeedbackByTicketRequest(id)
      .then((res) => setFeedback(res.data?.feedback || null))
      .catch(() => {});
  }, [id, detail?.ticket?.status, user?.role]);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    listUsersRequest({ role: 'ENGINEER', isActive: 'true' })
      .then((res) => setEngineers(res.data?.users || []))
      .catch(() => {});
  }, [user?.role]);

  const handleAssign = async () => {
    if (!assigneeId) {
      showError('Select an engineer to assign.');
      return;
    }
    setBusy(true);
    try {
      await assignTicketRequest(id, assigneeId);
      showSuccess('Ticket assigned successfully.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to assign ticket.'));
    } finally {
      setBusy(false);
    }
  };

  const handlePriorityUpdate = async () => {
    setBusy(true);
    try {
      await updateTicketRequest(id, { priority });
      showSuccess(`Priority updated to ${priority} (SLA recalculated if active).`);
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update priority.'));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateTicketStatusRequest(id, { status, resolutionNotes });
      showSuccess(`Ticket status updated to ${status}.`);
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to update status.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    try {
      await addCommentRequest(id, commentText.trim());
      setCommentText('');
      showSuccess('Comment added.');
      await loadDetail();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to post comment.'));
    } finally {
      setBusy(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackError('');
    if (rating < 1 || rating > 5) {
      setFeedbackError('Please select a rating from 1 to 5 stars.');
      return;
    }

    setFeedbackSubmitting(true);
    try {
      const res = await submitFeedbackRequest({
        ticketId: id,
        rating,
        comment: feedbackComment.trim(),
      });
      setFeedback(res.data?.feedback || null);
      showSuccess('Thank you! Your feedback has been submitted.');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to submit feedback.');
      setFeedbackError(msg);
      showError(msg);
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  if (loading) {
    return <p className="muted">Loading ticket details...</p>;
  }

  if (error || !detail?.ticket) {
    return (
      <div className="stack-lg">
        <div className="alert alert-error">{error || 'Ticket not found.'}</div>
        <Link to="/tickets">← Back to Tickets</Link>
      </div>
    );
  }

  const { ticket, comments = [], activities = [] } = detail;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <Link to="/tickets" className="muted" style={{ fontSize: '0.875rem' }}>
            ← Back to Tickets
          </Link>
          <h1 className="page-title" style={{ marginTop: '0.25rem' }}>
            {ticket.ticketNumber}: {ticket.title}
          </h1>
        </div>
        <div className="badge-group">
          <span className={getPriorityClass(ticket.priority)}>{ticket.priority}</span>
          <span className={getStatusClass(ticket.status)}>{ticket.status}</span>
          <SlaBadge sla={ticket.sla} />
        </div>
      </div>

      <div className="detail-grid">
        <div className="stack-lg">
          <div className="card">
            <h3 className="card-heading">Description</h3>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{ticket.description}</p>
            <div className="meta-row">
              <span><strong>Category:</strong> {ticket.category}</span>
              <span><strong>Created By:</strong> {ticket.createdBy?.name}</span>
              <span><strong>Assigned To:</strong> {ticket.assignedTo?.name || 'Unassigned'}</span>
              <span><strong>SLA Deadline:</strong> {formatDateTime(ticket.slaDeadline)}</span>
            </div>
            {ticket.resolutionNotes && (
              <div className="resolution-box">
                <strong>Resolution Details:</strong>
                <p style={{ margin: '0.25rem 0 0', whiteSpace: 'pre-wrap' }}>
                  {ticket.resolutionNotes}
                </p>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="card-heading">Comments ({comments.length})</h3>
            <div className="comment-list">
              {comments.length === 0 ? (
                <p className="muted">No comments yet.</p>
              ) : (
                comments.map((c) => (
                  <div key={c._id} className="comment-item">
                    <div className="comment-meta">
                      <strong>{c.author?.name}</strong>
                      <span className="muted">({c.author?.role}) · {formatDateTime(c.createdAt)}</span>
                    </div>
                    <p style={{ margin: '0.25rem 0 0', whiteSpace: 'pre-wrap' }}>{c.message}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="form-stack" style={{ marginTop: '1rem' }}>
              <div className="form-group">
                <label htmlFor="commentText">Add Comment</label>
                <textarea
                  id="commentText"
                  rows={3}
                  placeholder="Write an update or troubleshooting note..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary" disabled={busy || !commentText.trim()}>
                  Post Comment
                </button>
              </div>
            </form>
          </div>

          {['Resolved', 'Closed'].includes(ticket.status) &&
            (user?.role === 'EMPLOYEE' || user?.role === 'ADMIN') && (
              <div className="card">
                <h3 className="card-heading">Service Feedback &amp; Rating</h3>
                {feedback ? (
                  <div className="stack-lg" style={{ gap: '0.5rem' }}>
                    <div style={{ fontSize: '1.25rem', color: '#C18A42' }}>
                      {'★'.repeat(feedback.rating)}{'☆'.repeat(5 - feedback.rating)}{' '}
                      <span style={{ fontSize: '0.9rem', color: 'var(--text)' }}>
                        ({feedback.rating}/5)
                      </span>
                    </div>
                    {feedback.comment && (
                      <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{feedback.comment}</p>
                    )}
                    <small className="muted">
                      Submitted on {formatDateTime(feedback.createdAt)}
                    </small>
                  </div>
                ) : user?.role === 'EMPLOYEE' &&
                  String(ticket.createdBy?._id || ticket.createdBy) === String(user?._id) ? (
                  <form onSubmit={handleFeedbackSubmit} className="form-stack">
                    {feedbackError && (
                      <div className="alert alert-error" role="alert">
                        {feedbackError}
                      </div>
                    )}
                    <div className="form-group">
                      <label>Rating</label>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                            onClick={() => setRating(star)}
                            style={{
                              fontSize: '1.5rem',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: star <= rating ? '#C18A42' : '#D8CFC2',
                              padding: '0 0.15rem',
                            }}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="feedbackComment">Optional Comment (max 1000 chars)</label>
                      <textarea
                        id="feedbackComment"
                        rows={3}
                        maxLength={1000}
                        placeholder="Share how your issue was handled..."
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                      />
                    </div>
                    <div>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={feedbackSubmitting}
                      >
                        {feedbackSubmitting ? 'Submitting...' : 'Submit Feedback'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="muted" style={{ margin: 0 }}>No feedback submitted yet.</p>
                )}
              </div>
            )}
        </div>

        <div className="stack-lg">
          {user?.role === 'ADMIN' && (
            <div className="card form-stack">
              <h3 className="card-heading" style={{ margin: 0 }}>Admin Controls</h3>

              <div className="form-group">
                <label htmlFor="assigneeId">Assign Engineer</label>
                <div className="inline-control">
                  <select
                    id="assigneeId"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                  >
                    <option value="">Select engineer...</option>
                    {engineers.map((eng) => (
                      <option key={eng._id} value={eng._id}>
                        {eng.name} ({eng.email})
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-primary" onClick={handleAssign} disabled={busy}>
                    Assign
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="prioritySelect">Priority</label>
                <div className="inline-control">
                  <select
                    id="prioritySelect"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {TICKET_PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handlePriorityUpdate}
                    disabled={busy}
                  >
                    Update
                  </button>
                </div>
              </div>
            </div>
          )}

          {(user?.role === 'ENGINEER' || user?.role === 'ADMIN') && (
            <div className="card">
              <h3 className="card-heading">Update Status &amp; Resolution</h3>
              <form onSubmit={handleStatusUpdate} className="form-stack">
                <div className="form-group">
                  <label htmlFor="statusSelect">Status</label>
                  <select id="statusSelect" value={status} onChange={(e) => setStatus(e.target.value)}>
                    {TICKET_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="resolutionNotes">Resolution Notes</label>
                  <textarea
                    id="resolutionNotes"
                    rows={3}
                    placeholder="Document root cause and fix..."
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Save Status
                </button>
              </form>
            </div>
          )}

          <div className="card">
            <h3 className="card-heading">Activity Timeline</h3>
            {activities.length === 0 ? (
              <p className="muted">No activity recorded.</p>
            ) : (
              <ul className="timeline">
                {activities.map((act) => (
                  <li key={act._id} className="timeline-item">
                    <div className="timeline-action">{act.action.replace(/_/g, ' ')}</div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      {act.performedBy?.name || 'System'} · {formatDateTime(act.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TicketDetailPage;
