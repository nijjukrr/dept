const express = require('express');
const router = express.Router();
const { supabase } = require('../db/supabase');
const { authMiddleware } = require('../middleware/auth');

// ─── GET /api/notifications — Notifications for authenticated user ───────────
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: 'Failed to load notifications' });
    }

    const list = req.user.role === 'admin' || req.user.is_hod
      ? (data || []).filter(n => n.type !== 'od_student_request')
      : data || [];
    const unreadCount = list.filter(n => !n.is_read).length;

    res.json({
      success: true,
      unread_count: unreadCount,
      count: list.length,
      data: list,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// ─── PATCH /api/notifications/read-all — Mark all notifications as read ───────
router.patch('/read-all', authMiddleware, async (req, res) => {
  try {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', req.user.id);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notifications as read' });
  }
});

// ─── PATCH /api/notifications/:id/read — Mark single notification as read ─────
router.patch('/:id/read', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('recipient_id', req.user.id)
      .select()
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

// ─── DELETE /api/notifications/clear-seen — Delete all seen notifications ──────
router.delete('/clear-seen', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .delete()
      .eq('recipient_id', req.user.id)
      .eq('is_read', true)
      .select('id');

    if (error) {
      return res.status(500).json({ error: 'Failed to clear seen notifications' });
    }

    res.json({ success: true, cleared: (data || []).length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear seen notifications' });
  }
});

// ─── DELETE /api/notifications/:id — Delete a single notification ────────────
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', req.params.id)
      .eq('recipient_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ success: true, id: data.id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove notification' });
  }
});

module.exports = router;
