const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { supabase, getAdminScope } = require('../db/supabase');
const { authMiddleware, hodMiddleware } = require('../middleware/auth');

async function createNotification({ recipientId, title, message, type = 'od_update', relatedId = null }) {
  if (!recipientId) return;
  const { error } = await supabase.from('notifications').insert({
    id: `notif_${crypto.randomUUID()}`,
    recipient_id: recipientId,
    title,
    message,
    type,
    related_id: relatedId,
    is_read: false,
    created_at: new Date().toISOString(),
  });
  if (error) {
    console.error('Notification insert failed:', error.message);
  }
}

async function notifyAllAdmins({ title, message, type = 'od_approved', relatedId = null }) {
  const [{ data: admins }, { data: hodFaculty }] = await Promise.all([
    supabase.from('users').select('id').eq('role', 'admin'),
    supabase.from('faculty').select('user_id').eq('is_hod', true),
  ]);

  const recipients = new Set([
    ...(admins || []).map(a => a.id),
    ...(hodFaculty || []).map(f => f.user_id),
  ].filter(Boolean));

  for (const adminId of recipients) {
    await createNotification({ recipientId: adminId, title, message, type, relatedId });
  }
}

async function findClassAdvisors(studentClass) {
  if (!studentClass) return [];
  const { data: facultyList } = await supabase
    .from('faculty')
    .select('user_id, name, advising_class, is_hod')
    .eq('advising_class', studentClass);

  return (facultyList || []).filter(f => !f.is_hod);
}

async function findClassAdvisorId(studentClass) {
  const advisors = await findClassAdvisors(studentClass);
  const preferred = advisors.find(a => a.name && !a.name.startsWith('ADVISOR ')) || advisors[0];
  return preferred?.user_id || null;
}

// ─── GET /api/od/students — Student list for forming OD teams ─────────────────
router.get('/students', authMiddleware, async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    let query = supabase
      .from('students')
      .select('user_id, name, roll_no, reg_no, class, class_teacher, batch')
      .order('roll_no');

    if (req.user.role==='student') {
      if (!search) return res.json({success:true,students:[]});
      query=query.eq('class',req.user.class).eq('batch',req.user.batch);
    }
    // If an advisor (non-HOD) opens the OD form, scope to their allotted class/batch
    if (req.user.role === 'faculty' && !req.user.is_hod) {
      const scope = await getAdminScope(req.user.id, req.user.role);
      if (!scope.hasFullAccess && scope.advisingClass) {
        query = query.eq('class', scope.advisingClass);
        if (scope.advisingBatch) query = query.eq('batch', scope.advisingBatch);
      }
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to load students' });

    let list = data || [];
    if (search) {
      list = list.filter(s =>
        (s.name || '').toLowerCase().includes(search) ||
        (s.roll_no || '').toLowerCase().includes(search) ||
        (s.reg_no || '').toLowerCase().includes(search) ||
        (s.class || '').toLowerCase().includes(search)
      );
    }

    res.json({ success: true, students: list });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load students for OD team' });
  }
});

// ─── GET /api/od — Role-scoped OD requests list ───────────────────────────────
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('od_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: 'Failed to fetch OD requests' });
    const all = data || [];

    let filtered = [];
    if (req.user.role === 'student') {
      filtered = all.filter(r =>
        r.submitted_by === req.user.id ||
        (Array.isArray(r.members) && r.members.some(m => m.user_id === req.user.id || m.roll_no === req.user.roll_no))
      );
    } else if (req.user.role === 'faculty' && !req.user.is_hod) {
      const scope = await getAdminScope(req.user.id, req.user.role);
      filtered = all.filter(r =>
        r.advisor_id === req.user.id ||
        (scope.advisingClass && r.student_class === scope.advisingClass)
      );
    } else {
      filtered = all.filter(r => r.status === 'approved_by_advisor');
    }

    const normalized = filtered.map(r => (
      r.status === 'approved_by_advisor' && !r.hod_status
        ? { ...r, hod_status: 'pending' }
        : r
    ));

    const stats = {
      total: normalized.length,
      pending_advisor: normalized.filter(r => r.status === 'pending_advisor').length,
      approved_by_advisor: normalized.filter(r => r.status === 'approved_by_advisor').length,
      rejected_by_advisor: normalized.filter(r => r.status === 'rejected_by_advisor').length,
      hod_pending: normalized.filter(r => r.status === 'approved_by_advisor' && (!r.hod_status || r.hod_status === 'pending')).length,
      hod_meet: normalized.filter(r => r.hod_status === 'meet').length,
      hod_no: normalized.filter(r => r.hod_status === 'no').length,
    };

    res.json({ success: true, data: normalized, stats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch OD requests' });
  }
});

// ─── POST /api/od/requests — Student forms a team & sends OD request to Teacher ──
router.post('/requests', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Use teacher OD submission for faculty accounts.' });
    }

    const { team_name, event_name, venue, college_name, start_date, end_date, members, remarks } = req.body;
    if (!team_name?.trim() || !event_name?.trim() || !start_date || !end_date) {
      return res.status(400).json({ error: 'Team name, event name, start date, and end date are required.' });
    }
    if (end_date < start_date) {
      return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
    }

    const normalizedMembers = Array.isArray(members) && members.length > 0
      ? members
      : [{ user_id: req.user.id, name: req.user.name || 'Student', roll_no: req.user.roll_no || req.user.id, class: req.user.class || 'CSE-A', role: 'Team Lead' }];

    const leaderMember = normalizedMembers.find(m => /leader|lead/i.test(m.role || '')) || normalizedMembers[0];
    const studentClass = leaderMember?.class || req.user.class || 'CSE-A';
    const studentBatch = leaderMember?.batch || req.user.batch || '2025-2029';
    const advisors = await findClassAdvisors(studentClass);
    const primaryAdvisor = advisors.find(a => a.name && !a.name.startsWith('ADVISOR ')) || advisors[0] || null;
    const advisorId = primaryAdvisor?.user_id || null;

    const record = {
      id: `od_${crypto.randomUUID()}`,
      team_name: team_name.trim(),
      event_name: event_name.trim(),
      venue: (venue || '').trim(),
      college_name: (college_name || '').trim(),
      start_date,
      end_date,
      members: normalizedMembers,
      remarks: (remarks || '').trim(),
      student_class: studentClass,
      student_batch: studentBatch,
      submitted_by: req.user.id,
      submitted_by_name: req.user.name || req.user.roll_no || 'Student',
      submitted_by_role: 'student',
      advisor_id: advisorId,
      advisor_name: primaryAdvisor?.name || (advisorId ? `ADVISOR ${studentClass}` : null),
      advisor_remarks: '',
      status: 'pending_advisor',
      hod_status: null,
      hod_remarks: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase.from('od_requests').insert(record).select().single();
    if (error) return res.status(500).json({ error: 'Failed to submit OD request' });

    await notifySubmission(req.user,record.event_name,record.id);
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit OD request' });
  }
});

// ─── POST /api/od/advisor-apply — Teacher applies OD with date directly to HOD ──
router.post('/advisor-apply', authMiddleware, async (req, res) => {
  try {
    if (!['faculty', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only teachers or admin can submit faculty OD applications.' });
    }

    const { team_name, event_name, venue, college_name, start_date, end_date, members, remarks } = req.body;
    if (!team_name?.trim() || !event_name?.trim() || !start_date || !end_date) {
      return res.status(400).json({ error: 'Team name, event name, start date, and end date are required.' });
    }
    if (end_date < start_date) {
      return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
    }

    const scope = await getAdminScope(req.user.id, req.user.role);
    const studentClass = scope.advisingClass || req.body.student_class || 'CSE';
    const studentBatch = scope.advisingBatch || '2025-2029';

    const record = {
      id: `od_${crypto.randomUUID()}`,
      team_name: team_name.trim(),
      event_name: event_name.trim(),
      venue: (venue || '').trim(),
      college_name: (college_name || '').trim(),
      start_date,
      end_date,
      members: Array.isArray(members) ? members : [],
      remarks: (remarks || '').trim(),
      student_class: studentClass,
      student_batch: studentBatch,
      submitted_by: req.user.id,
      submitted_by_name: req.user.name || `ADVISOR ${studentClass}`,
      submitted_by_role: req.user.role,
      advisor_id: req.user.id,
      advisor_name: req.user.name || `ADVISOR ${studentClass}`,
      advisor_remarks: (remarks || '').trim(),
      status: 'approved_by_advisor',
      hod_status: 'pending',
      hod_remarks: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase.from('od_requests').insert(record).select().single();
    if (error) return res.status(500).json({ error: 'Failed to submit OD application' });

    await notifyAllAdmins({
      title: `OD Applied by ${record.advisor_name} (${studentClass})`,
      message: `Team "${record.team_name}" approved/applied for ${record.event_name} (${start_date} to ${end_date}).`,
      type: 'od_approved',
      relatedId: record.id,
    });

    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit faculty OD application' });
  }
});

// ─── PATCH /api/od/:id/advisor-decision — Teacher approves or rejects student OD ──
router.patch('/:id/advisor-decision', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'faculty' || req.user.is_hod) {
      return res.status(403).json({ error: 'Only class advisors can forward OD requests.' });
    }

    const { id } = req.params;
    const { decision, start_date, end_date, remarks } = req.body;
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be "approve" or "reject".' });
    }

    const { data: existing, error: fErr } = await supabase
      .from('od_requests')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fErr || !existing) {
      return res.status(404).json({ error: 'OD request not found.' });
    }

    if (req.user.role === 'faculty' && !req.user.is_hod) {
      const scope = await getAdminScope(req.user.id, req.user.role);
      if ((!scope.advisingClass || existing.student_class !== scope.advisingClass) && existing.advisor_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only review OD requests for your allotted class.' });
      }
    }

    const nextStart = start_date || existing.start_date;
    const nextEnd = end_date || existing.end_date;
    const isApprove = decision === 'approve';

    const updates = {
      status: isApprove ? 'approved_by_advisor' : 'rejected_by_advisor',
      hod_status: isApprove ? 'pending' : null,
      start_date: nextStart,
      end_date: nextEnd,
      advisor_id: req.user.id,
      advisor_name: req.user.name || existing.advisor_name || 'Class Advisor',
      advisor_remarks: (remarks || '').trim(),
      updated_at: new Date().toISOString(),
    };

    const { data: updated, error: uErr } = await supabase
      .from('od_requests')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (uErr) return res.status(500).json({ error: 'Failed to update OD request' });

    if (isApprove) {
      await notifyAllAdmins({
        title: `OD Approved by ${updates.advisor_name} (${existing.student_class})`,
        message: `Team "${existing.team_name}" for ${existing.event_name} (${nextStart} to ${nextEnd}) was approved and forwarded to HOD/Admin.`,
        type: 'od_approved',
        relatedId: id,
      });

      await createNotification({
        recipientId: existing.submitted_by,
        title: `OD Request Approved by ${updates.advisor_name}`,
        message: `Your OD request for "${existing.team_name}" (${existing.event_name}) was approved and sent to HOD/Admin.`,
        type: 'od_approved',
        relatedId: id,
      });
    } else {
      await createNotification({
        recipientId: existing.submitted_by,
        title: `OD Request Rejected by ${updates.advisor_name}`,
        message: `Your OD request for "${existing.team_name}" was rejected.${updates.advisor_remarks ? ' Reason: ' + updates.advisor_remarks : ''}`,
        type: 'od_rejected',
        relatedId: id,
      });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process advisor decision' });
  }
});

// ─── PATCH /api/od/:id/hod-decision — HOD marks Meet or No after event ─────────
router.patch('/:id/hod-decision', authMiddleware, hodMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, remarks } = req.body;
    if (!['meet', 'no'].includes(decision)) {
      return res.status(400).json({ error: 'HOD decision must be "meet" or "no".' });
    }

    const { data: existing, error: fErr } = await supabase
      .from('od_requests')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fErr || !existing) {
      return res.status(404).json({ error: 'OD record not found.' });
    }

    if (existing.status !== 'approved_by_advisor') {
      return res.status(409).json({ error: 'Advisor approval is required before HOD review.' });
    }
    const nowIso = new Date().toISOString();
    const updatePayload = {
      hod_status: decision,
      hod_remarks: (remarks || '').trim(),
      hod_updated_at: nowIso,
      updated_at: nowIso,
    };

    let { data: updated, error: uErr } = await supabase
      .from('od_requests')
      .update(updatePayload)
      .eq('status', 'approved_by_advisor')
      .eq('id', id)
      .select()
      .single();

    if (uErr && (uErr.code === '42703' || uErr.code === 'PGRST204' || uErr.message?.includes('hod_updated_at'))) {
      const { hod_updated_at, ...fallbackPayload } = updatePayload;
      const retry = await supabase
        .from('od_requests')
        .update(fallbackPayload)
        .eq('status', 'approved_by_advisor')
        .eq('id', id)
        .select()
        .single();
      updated = retry.data;
      uErr = retry.error;
    }

    if (uErr) return res.status(500).json({ error: 'Failed to save HOD decision' });

    const classAdvisors = await findClassAdvisors(existing.student_class);
    const teacherIds = new Set([existing.advisor_id, ...classAdvisors.map(a => a.user_id)].filter(Boolean));
    const label = decision === 'meet' ? 'MEET' : 'NO';
    const detailText = decision === 'meet'
      ? `HOD marked "${existing.team_name}" (${existing.event_name}) as MEET — students have not met HOD yet and must meet HOD.`
      : `HOD marked "${existing.team_name}" (${existing.event_name}) as NO — team already met HOD / cleared.`;

    for (const teacherId of teacherIds) {
      await createNotification({
        recipientId: teacherId,
        title: `HOD Marked ${label}: ${existing.team_name}`,
        message: detailText,
        type: decision === 'meet' ? 'hod_meet' : 'hod_cleared',
        relatedId: id,
      });
    }

    if (existing.submitted_by && !teacherIds.has(existing.submitted_by)) {
      await createNotification({
        recipientId: existing.submitted_by,
        title: `HOD Marked ${label}: ${existing.team_name}`,
        message: detailText,
        type: decision === 'meet' ? 'hod_meet' : 'hod_cleared',
        relatedId: id,
      });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record HOD decision' });
  }
});

async function notifySubmission(user,event,id) {
  const notice = {title:'New OD request',message:user.name+' · '+user.class+' · '+event,
    type:'od_student_request',relatedId:id};
  const {data,error} = await supabase.from('faculty').select('user_id,is_hod')
    .eq('advising_class',user.class).eq('advising_batch',user.batch);
  if (error) console.error('Unable to load assigned advisors',error.code);
  const advisors = (data || []).filter(person=>!person.is_hod);
  await Promise.all(advisors.map(person=>createNotification({...notice,recipientId:person.user_id})));
}
router.notifySubmission = notifySubmission;
router.notifyAllAdmins = notifyAllAdmins;
module.exports = router;
