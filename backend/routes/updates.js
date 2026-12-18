const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getLiveData } = require('../services/liveData');
const { withHttpCache } = require('../services/httpCache');
const { authMiddleware } = require('../middleware/auth');
const { supabase } = require('../db/supabase');

router.get('/', authMiddleware, withHttpCache('updates:all', 300), async (req, res) => {
  const data = await getLiveData();
  res.json({
    hackathons: data.hackathons,
    internships: data.internships,
    jobs: data.jobs,
    lastUpdated: new Date(data.lastFetch).toISOString()
  });
});

router.get('/hackathons', authMiddleware, withHttpCache('updates:hackathons', 300), async (req, res) => {
  const data = await getLiveData();
  res.json(data.hackathons);
});

router.get('/internships', authMiddleware, withHttpCache('updates:internships', 300), async (req, res) => {
  const data = await getLiveData();
  res.json(data.internships);
});

router.get('/jobs', authMiddleware, withHttpCache('updates:jobs', 300), async (req, res) => {
  const data = await getLiveData();
  res.json(data.jobs);
});

// ─── GET /api/updates/applications — Student's applied internships/opportunities ──
router.get('/applications', authMiddleware, async (req, res) => {
  const { data } = await supabase
    .from('internship_applications')
    .select('*')
    .eq('user_id', req.user.id)
    .order('applied_at', { ascending: false });

  res.json({ success: true, applications: data || [] });
});

// ─── POST /api/updates/apply — Student applies for an internship/opportunity ──
router.post('/apply', authMiddleware, async (req, res) => {
  const { opportunity_id, title, company, type, link } = req.body;
  if (!opportunity_id || !title) {
    return res.status(400).json({ error: 'Opportunity ID and title are required.' });
  }

  const record = {
    id: `app_${crypto.randomUUID()}`,
    user_id: req.user.id,
    roll_no: req.user.roll_no || null,
    student_name: req.user.name || 'Student',
    opportunity_id: String(opportunity_id),
    title,
    company: company || '',
    type: type || 'internship',
    link: link || '',
    status: 'applied',
    applied_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('internship_applications')
    .upsert(record, { onConflict: 'user_id,opportunity_id' })
    .select()
    .single();

  if (error) return res.status(500).json({ error: 'Failed to record application' });
  res.status(201).json({ success: true, application: data });
});

module.exports = router;
