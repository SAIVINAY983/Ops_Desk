import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  listMyNotificationsRequest,
  markNotificationReadRequest,
} from '../services/workflowService';
import { formatDateTime } from '../utils/formatters';

function NotificationsPage() {
  const { showError } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMyNotificationsRequest();
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationReadRequest(id);
      await loadNotifications();
    } catch (err) {
      showError(getErrorMessage(err, 'Failed to mark notification read.'));
    }
  };

  return (
    <div className="stack-lg">
      <div>
        <h1 className="page-title">Notifications</h1>
        <p className="muted">{unreadCount} unread notification(s)</p>
      </div>

      {loading ? (
        <p className="muted">Loading notifications...</p>
      ) : notifications.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>You have no notifications.</p>
        </div>
      ) : (
        <div className="stack-lg">
          {notifications.map((n) => (
            <div key={n._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: n.isRead ? 500 : 700 }}>{n.title}</div>
                <p style={{ margin: '0.25rem 0' }}>{n.message}</p>
                <small className="muted">{formatDateTime(n.createdAt)}</small>
              </div>
              {!n.isRead && (
                <button type="button" className="btn btn-outline" onClick={() => handleMarkRead(n._id)}>
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default NotificationsPage;
