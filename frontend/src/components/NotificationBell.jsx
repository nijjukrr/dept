import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await client.get('/notifications');
      if (res.data?.success) {
        setNotifications(res.data.data || []);
        setUnreadCount(res.data.unread_count || 0);
      }
    } catch {
      // ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
    const tick = () => { if (!document.hidden) fetchNotifications(); };
    const timer = setInterval(tick, 12000);
    document.addEventListener('visibilitychange',tick);
    window.addEventListener('inbox-change',fetchNotifications);
    return () => {clearInterval(timer); document.removeEventListener("visibilitychange",tick); window.removeEventListener('inbox-change',fetchNotifications);};
  }, [fetchNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const escape=e=>{if(e.key==='Escape' && open){setOpen(false);containerRef.current?.querySelector('button')?.focus();}};
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown',escape);
    return () => {document.removeEventListener('mousedown', handleOutside); document.removeEventListener('keydown',escape);};
  }, [open]);

  const markRead = async (n) => {
    if (!n.is_read) {
      try {
        await client.patch(`/notifications/${n.id}/read`);
        setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
        setUnreadCount(prev => Math.max(0, prev - 1));
      } catch {}
    }
    setOpen(false);
    if(n.type==='attendance') return navigate('/attendance?term='+encodeURIComponent(n.related_id));
    navigate(n.type==='achievement' ? (user.role==='student' ? '/profile/'+user.id : '/admin?tab=approvals') : user.role==='student' ? '/od?tab=my_requests' : '/od');
  };

  const markAllRead = async () => {
    try {
      await client.patch('/notifications/read-all');
      setNotifications(prev => prev.map(item => ({ ...item, is_read: true })));
      setUnreadCount(0);
    } catch {}
  };

  const clearSeen = async () => {
    try {
      await client.delete('/notifications/clear-seen');
      setNotifications(prev => prev.filter(item => !item.is_read));
    } catch {}
  };

  const removeOne = async (e, n) => {
    e.stopPropagation();
    try {
      await client.delete(`/notifications/${n.id}`);
      setNotifications(prev => prev.filter(item => item.id !== n.id));
      if (!n.is_read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch {}
  };

  const seenCount = notifications.filter(item => item.is_read).length;

  if (!user) return null;

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => { setOpen(v => !v); fetchNotifications(); }}
        className="btn btn-ghost btn-sm"
        aria-expanded={open} aria-label="Notifications"
        title="Notifications"
        style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: -4,
            right: -4,
            minWidth: 18,
            height: 18,
            borderRadius: 999,
            background: '#ef4444',
            color: '#ffffff',
            fontSize: 10.5,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 5px',
          }}>
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="card inbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            width: 340,
            maxWidth: '90vw',
            maxHeight: 420,
            overflowY: 'auto',
            padding: 14,
            zIndex: 2000,
            boxShadow: 'var(--shadow-lg)',
            border: '1.5px solid var(--border-strong)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid var(--border)', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--color-text)' }}>
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  style={{ background: 'none', border: 'none', color: 'var(--accent-text)', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}
                >
                  <CheckCheck size={13} /> Mark read
                </button>
              )}
              {seenCount > 0 && (
                <button
                  type="button"
                  onClick={clearSeen}
                  title="Remove all seen notifications"
                  style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#ef4444', borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Trash2 size={12} /> Clear Seen ({seenCount})
                </button>
              )}
            </div>
          </div>

          {notifications.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', fontSize: 13, color: 'var(--color-text-muted)' }}>
              No notifications yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {notifications.slice(0, 15).map(n => (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => markRead(n)}
                  onKeyDown={(e) => e.key === 'Enter' && markRead(n)}
                  style={{
                    position: 'relative',
                    textAlign: 'left',
                    padding: '10px 30px 10px 12px',
                    borderRadius: 10,
                    cursor: 'pointer',
                    background: n.is_read ? 'var(--bg-secondary)' : 'var(--accent-soft)',
                    border: `1px solid ${n.is_read ? 'var(--border)' : 'var(--accent-border)'}`,
                    color: 'var(--color-text)',
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => removeOne(e, n)}
                    aria-label="Clear notification"
                    title="Clear notification"
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--color-text-muted)',
                      cursor: 'pointer',
                      padding: 2,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 4,
                    }}
                  >
                    <X size={13} />
                  </button>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--color-text)', marginBottom: 3 }}>
                    {n.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.4 }}>
                    {n.message}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--color-text-faint)', marginTop: 4 }}>
                    {new Date(n.created_at).toLocaleString()} {n.is_read ? '· Seen' : '· Unread'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
