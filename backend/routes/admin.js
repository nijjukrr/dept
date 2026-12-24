const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { supabase, getAdminScope } = require('../db/supabase');
const { authMiddleware, adminMiddleware, strictAdminMiddleware, hodMiddleware, facultyAdvisorMiddleware } = require('../middleware/auth');
const cache = require('../services/cache');
const { getSectionFromRegisterNo } = require('../services/sectionService');

const { getLeaderboardStats, isApprovedAchievement, fetchVerifiedAchievements } = require('../services/scoringService');

router.use(authMiddleware, adminMiddleware);

function generateTemporaryPassword() {
  return crypto.randomBytes(12).toString('hex');
}

// Generate individual links only after an official roster has confirmed the
// destination address. A mail-merge operator can send the returned links; the
// portal does not email or log the raw tokens.
router.post('/accounts/activation-links', hodMiddleware, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ids = req.body?.user_ids;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 25 || new Set(ids).size !== ids.length || ids.some(id => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))) {
    return res.status(400).json({ error: 'Select 1 to 25 distinct student accounts.' });
  }
  const publicUrl = process.env.PUBLIC_APP_URL;
  let origin;
  try {
    const parsed = new URL(publicUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) throw new Error('Invalid URL');
    origin = parsed.origin;
  } catch {
    return res.status(503).json({ error: 'Invitation delivery URL is not configured.' });
  }

  const { data: accounts, error } = await supabase.from('users')
    .select('id,email,role,email_verified,must_change_password').in('id', ids);
  if (error || accounts?.length !== ids.length || accounts.some(a => a.role !== 'student' || !a.email_verified || !a.must_change_password || !/^[a-z]+25cs@csakty\.ac\.in$/.test(a.email || ''))) {
    return res.status(400).json({ error: 'Every selected student must have a roster-verified institutional email and a pending activation.' });
  }

  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  const invitations = accounts.map(account => {
    const token = crypto.randomBytes(32).toString('base64url');
    return { account, token, token_hash: crypto.createHash('sha256').update(token).digest('hex') };
  });
  const { error: insertError } = await supabase.from('account_activation_tokens').insert(
    invitations.map(({ account, token_hash }) => ({ user_id: account.id, token_hash, expires_at: expiresAt }))
  );
  if (insertError) {
    console.error('Activation link issuance failed:', insertError.message);
    return res.status(500).json({ error: 'Could not issue activation links.' });
  }

  res.json({ expires_at: expiresAt, invitations: invitations.map(({ account, token }) => ({ user_id: account.id, email: account.email, activation_url: `${origin}/activate#${token}` })) });
});

// A HOD confirms a batch against the official institutional directory before
// addresses become eligible for individual invitations.
router.post('/accounts/verify-student-emails', hodMiddleware, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const rows = req.body?.students;
  if (req.body?.confirmed_against_official_roster !== true || !Array.isArray(rows) || rows.length < 1 || rows.length > 25 || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
    return res.status(400).json({ error: 'Confirm an official roster batch of 1 to 25 students.' });
  }

  const normalized = rows.map(row => ({
    roll_no: String(row.roll_no || '').trim().toUpperCase(),
    reg_no: String(row.reg_no || '').trim().toUpperCase(),
    email: String(row.email || '').trim().toLowerCase(),
    manual_review: row.manual_review === true,
  }));
  const rolls = normalized.map(row => row.roll_no);
  const emails = normalized.map(row => row.email);
  if (new Set(rolls).size !== rows.length || new Set(normalized.map(row => row.reg_no)).size !== rows.length || new Set(emails).size !== rows.length ||
      normalized.some(row => !/^[0-9]{2}CSE[0-9]{3}$/.test(row.roll_no) || !/^[a-z]+25cs@csakty\.ac\.in$/.test(row.email) || !row.reg_no)) {
    return res.status(400).json({ error: 'The roster has duplicate or invalid roll numbers, register numbers, or institutional emails.' });
  }

  const { data: students, error: studentError } = await supabase.from('students')
    .select('user_id,name,roll_no,reg_no').in('roll_no', rolls);
  if (studentError || students?.length !== rows.length) {
    return res.status(400).json({ error: 'Some roster students could not be matched by roll number.' });
  }
  const byRoll = new Map(students.map(student => [student.roll_no, student]));
  for (const row of normalized) {
    const student = byRoll.get(row.roll_no);
    if (!student || String(student.reg_no || '').toUpperCase() !== row.reg_no) {
      return res.status(400).json({ error: `Register number mismatch for ${row.roll_no}.` });
    }
    const namePart = String(student.name || '').toLowerCase().replace(/[.\s]/g, '');
    const expected = /^[a-z]+$/.test(namePart) ? `${namePart}25cs@csakty.ac.in` : null;
    if ((expected && row.email !== expected) || (!expected && !row.manual_review)) {
      return res.status(400).json({ error: `Check the proposed institutional email for ${row.roll_no} against the official directory.` });
    }
  }

  const ids = students.map(student => student.user_id);
  const [{ data: accounts, error: accountError }, { data: collisions, error: collisionError }] = await Promise.all([
    supabase.from('users').select('id,email,email_verified').in('id', ids),
    supabase.from('users').select('id,email').in('email', emails),
  ]);
  if (accountError || collisionError || accounts?.length !== rows.length) {
    return res.status(500).json({ error: 'Could not verify account details.' });
  }
  const byId = new Map(accounts.map(account => [account.id, account]));
  const rowById = new Map(students.map(student => [student.user_id, normalized.find(row => row.roll_no === student.roll_no)]));
  if (accounts.some(account => account.email_verified && account.email !== rowById.get(account.id)?.email) ||
      collisions.some(account => rowById.get(account.id)?.email !== account.email)) {
    return res.status(409).json({ error: 'An email is already used or a verified account has a different address.' });
  }

  const verified = [];
  const errors = [];
  for (const student of students) {
    const row = normalized.find(item => item.roll_no === student.roll_no);
    const account = byId.get(student.user_id);
    if (account.email_verified && account.email === row.email) {
      verified.push({ user_id: student.user_id, roll_no: student.roll_no, email: row.email });
      continue;
    }
    const { data: updated, error } = await supabase.from('users').update({ email: row.email, email_verified: true, must_change_password: true }).eq('id', student.user_id).eq('email_verified', false).select('id');
    if (error || updated?.length !== 1) {
      errors.push({ roll_no: student.roll_no, reason: 'Account update failed or was changed concurrently.' });
      continue;
    }
    const { error: academicError } = await supabase.from('academic_students').update({ email: row.email }).eq('user_id', student.user_id);
    if (academicError) errors.push({ roll_no: student.roll_no, reason: 'Account verified, but academic email update failed.' });
    verified.push({ user_id: student.user_id, roll_no: student.roll_no, email: row.email });
  }
  res.status(errors.length ? 207 : 200).json({ verified, errors });
});

function deriveClassRollNo(regNo) {
  const str = String(regNo || '').trim().toUpperCase();
  const fullMatch = str.match(/7140(\d{2})104(\d{3})$/);
  if (fullMatch) return `${fullMatch[1]}CSE${fullMatch[2]}`;
  return str;
}

async function resolveClassTeacher(studentClass) {
  if (!studentClass) return '';
  const { data: advisors } = await supabase
    .from('faculty')
    .select('name, is_hod')
    .eq('advising_class', studentClass);
  const match = (advisors || []).find(f => !f.is_hod && f.name && !f.name.startsWith('ADVISOR '))
    || (advisors || []).find(f => !f.is_hod)
    || (advisors || [])[0];
  return match?.name || `ADVISOR ${studentClass}`;
}

// ─── GET /api/admin/overview-stats ───────────────────────────────────────────
router.get('/overview-stats', async (req, res) => {
  try {
    const stats = await getLeaderboardStats();
    res.json(stats);
  } catch (err) {
    console.error('Overview stats error:', err);
    res.status(500).json({ error: 'Failed to fetch overview stats' });
  }
});

// ─── GET /api/admin/students ──────────────────────────────────────────────────
router.get('/students', async (req, res) => {
  const { search, class: cls, batch } = req.query;
  const scope = await getAdminScope(req.user.id, req.user.role);
  
  // Cache key includes req.user.id and specific access scope to guarantee isolation between advisors
  const scopeToken = scope.hasFullAccess ? 'full' : `${scope.advisingClass || ''}_${scope.advisingBatch || ''}`;
  const cacheKey = `admin:students:${req.user.id}:${scopeToken}:${cls || ''}:${batch || ''}:${search || ''}`;

  let cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  let query = supabase
    .from('students')
    .select('user_id, name, roll_no, reg_no, class, class_teacher, batch, date_of_birth, year, github, linkedin, avatar_url')
    .order('name');

  if (!scope.hasFullAccess) {
    if (!scope.advisingClass || !scope.advisingBatch) return res.json([]);
    query = query.eq('class', scope.advisingClass).eq('batch', scope.advisingBatch);
  } else {
    if (cls) query = query.eq('class', cls);
    if (batch) query = query.eq('batch', batch);
  }

  if (search) query = query.ilike('name', `%${search}%`);

  // Parallel fetch: profiles and all verified achievements
  const [pRes, aRes] = await Promise.all([
    query,
    supabase.from('achievements').select('user_id, points, status, verified, description').or('verified.eq.true,status.eq.approved')
  ]);

  if (pRes.error) return res.status(500).json({ error: 'Failed to fetch students', details: pRes.error.message });
  const profiles = pRes.data || [];
  const rawAchs = aRes.data || [];

  if (!profiles.length) {
    await cache.set(cacheKey, [], 1800);
    return res.json([]);
  }

  const validAchs = rawAchs.filter(isApprovedAchievement);

  const userIds = profiles.map(s => s.user_id);

  // Fetch emails and group achievements in parallel
  const [uRes] = await Promise.all([
    supabase.from('users').select('id, email').in('id', userIds)
  ]);

  const emailMap = Object.fromEntries((uRes.data || []).map(u => [u.id, u.email]));

  const achMap = {};
  for (const a of validAchs) {
    if (!achMap[a.user_id]) achMap[a.user_id] = { score: 0, count: 0 };
    achMap[a.user_id].score += a.points || 0;
    achMap[a.user_id].count++;
  }

  const result = profiles.map(s => ({
    id: s.user_id,
    email: emailMap[s.user_id] || '',
    ...s,
    class_teacher: s.class_teacher || (s.class ? `ADVISOR ${s.class}` : ''),
    score: achMap[s.user_id]?.score || 0,
    achievement_count: achMap[s.user_id]?.count || 0,
  })).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.achievement_count !== a.achievement_count) return b.achievement_count - a.achievement_count;
    return (a.name || '').localeCompare(b.name || '');
  });

  await cache.set(cacheKey, result, 1800);
  res.json(result);
});

// ─── POST /api/admin/students ─────────────────────────────────────────────────
router.post('/students', async (req, res) => {
  const scope = await getAdminScope(req.user.id, req.user.role);
  const { name, roll_no, reg_no, email, class: cls, batch, date_of_birth } = req.body;

  if (!name || !roll_no || !email) {
    return res.status(400).json({ error: 'Name, Roll No, and Email are required.' });
  }

  // Force advisor scope if not full admin
  let studentClass = cls;
  let studentBatch = batch;
  if (!scope.hasFullAccess) {
    if (!scope.advisingClass || !scope.advisingBatch) {
      return res.status(403).json({ error: 'You are not assigned to any class to add students.' });
    }
    studentClass = scope.advisingClass;
    studentBatch = scope.advisingBatch;
  } else if (!studentClass && (reg_no || roll_no)) {
    studentClass = getSectionFromRegisterNo(reg_no || roll_no, studentClass);
  }

  const requestedPassword = req.body.password && String(req.body.password).trim();
  const tempPassword = process.env.NODE_ENV === 'production' && ['admin123', 'advisor123', 'student123'].includes(requestedPassword)
    ? generateTemporaryPassword()
    : requestedPassword || generateTemporaryPassword();
  const password_hash = await bcrypt.hash(tempPassword, 10);

  // Insert into users
  const { data: newUser, error: uErr } = await supabase
    .from('users')
    .insert({ email: email.trim().toLowerCase(), password_hash, role: 'student', must_change_password: true })
    .select('id')
    .single();

  if (uErr) {
    if (uErr.code === '23505') return res.status(409).json({ error: 'A user with this email already exists.' });
    return res.status(500).json({ error: 'Failed to create user.', details: uErr.message });
  }

  const normalizedRoll = roll_no.trim().toUpperCase();
  const normalizedReg = reg_no ? reg_no.trim().toUpperCase() : null;
  const classTeacher = await resolveClassTeacher(studentClass);

  // Insert into students
  const { data: profile, error: pErr } = await supabase
    .from('students')
    .insert({
      user_id: newUser.id,
      name: name.trim().toUpperCase(),
      roll_no: normalizedRoll,
      reg_no: normalizedReg,
      class: studentClass,
      class_teacher: classTeacher,
      batch: studentBatch,
      date_of_birth: date_of_birth || null,
    })
    .select()
    .single();

  if (pErr) {
    await supabase.from('users').delete().eq('id', newUser.id);
    if (pErr.code === '23505') return res.status(409).json({ error: 'A student with this Roll No already exists.' });
    return res.status(500).json({ error: 'Failed to create student profile.', details: pErr.message });
  }

  // Also ensure academic_students record exists for Marksheet / CGPA linking
  try {
    await supabase.from('academic_students').upsert({
      roll_no: normalizedRoll,
      reg_no: normalizedReg || normalizedRoll,
      user_id: newUser.id,
      umis_no: normalizedReg || normalizedRoll,
      name: name.trim().toUpperCase(),
      email: email.trim().toLowerCase(),
      class: studentClass,
      class_teacher: classTeacher,
      batch: studentBatch || '2025-2029',
      institution_roll_no: normalizedReg || normalizedRoll,
      photo_path: '',
      pdf_page: 1,
      identity_status: 'exact_name_match',
    }, { onConflict: 'roll_no' });
  } catch { /* non-blocking if mocked in tests */ }

  // Clear cache for admin students
  await cache.delPrefix('admin:students:');
  await cache.delPrefix('leaderboard:');
  await cache.delPrefix('users:');
  await cache.delPrefix('academics:');

  // Return temporary password ONCE to authorized admin at account creation
  res.status(201).json({ ...profile, id: newUser.id, user_id: newUser.id, email, temporary_password: tempPassword });
});

// ─── POST /api/admin/students/import ──────────────────────────────────────────
router.post('/students/import', async (req, res) => {
  const scope = await getAdminScope(req.user.id, req.user.role);
  const rows = Array.isArray(req.body?.students) ? req.body.students : [];
  if (!rows.length) return res.status(400).json({ error: 'No students provided for import.' });

  if (!scope.hasFullAccess && (!scope.advisingClass || !scope.advisingBatch)) {
    return res.status(403).json({ error: 'You are not assigned to any class to import students.' });
  }

  let imported = 0;
  let skipped = 0;
  const errors = [];
  const seenPasswords = new Set();

  for (const raw of rows) {
    const name = String(raw.name || '').trim().toUpperCase();
    const rawReg = String(raw.regno || raw.reg_no || raw.roll_no || '').trim().toUpperCase();
    const email = String(raw.email || (rawReg ? `${rawReg.toLowerCase()}@cse.portal` : '')).trim().toLowerCase();
    const rollNo = String(raw.roll_no || deriveClassRollNo(rawReg)).trim().toUpperCase();
    const regNo = rawReg || rollNo;
    const studentClass = scope.hasFullAccess
      ? (String(raw.class || '').trim() || getSectionFromRegisterNo(regNo) || 'CSE-A')
      : scope.advisingClass;
    const studentBatch = scope.hasFullAccess
      ? (String(raw.batch || '').trim() || '2025-2029')
      : scope.advisingBatch;

    if (!name || !rollNo || !email) {
      skipped++;
      errors.push({ name: name || 'Unknown', email, reason: 'Missing required name, register/roll number, or email.' });
      continue;
    }

    const suppliedPassword = String(raw.password || '').trim();
    if (process.env.NODE_ENV === 'production' && (suppliedPassword.length < 12 || ['admin123', 'advisor123', 'student123'].includes(suppliedPassword) || seenPasswords.has(suppliedPassword))) {
      skipped++;
      errors.push({ name, email, reason: 'Provide a distinct temporary password of at least 12 characters for this student.' });
      continue;
    }

    const tempPassword = suppliedPassword || 'student123';
    seenPasswords.add(tempPassword);
    const password_hash = await bcrypt.hash(tempPassword, 10);

    const { data: newUser, error: uErr } = await supabase
      .from('users')
      .insert({ email, password_hash, role: 'student', must_change_password: true })
      .select('id')
      .single();

    if (uErr || !newUser) {
      skipped++;
      errors.push({ name, email, reason: uErr?.code === '23505' ? 'Email already exists.' : (uErr?.message || 'Failed to create user.') });
      continue;
    }

    const classTeacher = await resolveClassTeacher(studentClass);
    const { error: pErr } = await supabase
      .from('students')
      .insert({
        user_id: newUser.id,
        name,
        roll_no: rollNo,
        reg_no: regNo,
        class: studentClass,
        class_teacher: classTeacher,
        batch: studentBatch,
        date_of_birth: raw.dateOfBirth || raw.date_of_birth || null,
      });

    if (pErr) {
      await supabase.from('users').delete().eq('id', newUser.id);
      skipped++;
      errors.push({ name, email, reason: pErr.code === '23505' ? 'Roll number already exists.' : pErr.message });
      continue;
    }

    try {
      await supabase.from('academic_students').upsert({
        roll_no: rollNo,
        reg_no: regNo,
        user_id: newUser.id,
        umis_no: regNo,
        name,
        email,
        class: studentClass,
        class_teacher: classTeacher,
        batch: studentBatch,
        institution_roll_no: regNo,
        photo_path: '',
        pdf_page: 1,
        identity_status: 'exact_name_match',
      }, { onConflict: 'roll_no' });
    } catch { /* non-blocking */ }

    imported++;
  }

  await cache.delPrefix('admin:students:');
  await cache.delPrefix('leaderboard:');
  await cache.delPrefix('users:');
  await cache.delPrefix('academics:');

  res.json({ success: imported, imported, skipped, errors });
});

// ─── POST /api/admin/students/:id/reset-password ──────────────────────────────
router.post('/students/:id/reset-password', async (req, res) => {
  const { id } = req.params;
  const scope = await getAdminScope(req.user.id, req.user.role);

  const { data: currentStudent } = await supabase
    .from('students')
    .select('user_id, class, batch')
    .eq('user_id', id)
    .maybeSingle();

  if (!currentStudent) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  if (!scope.hasFullAccess && (currentStudent.class !== scope.advisingClass || currentStudent.batch !== scope.advisingBatch)) {
    return res.status(403).json({ error: 'You can only reset passwords for students in your assigned class.' });
  }

  const requestedPassword = req.body?.password && String(req.body.password).trim();
  const newPassword = process.env.NODE_ENV === 'production'
    ? (requestedPassword && !['admin123', 'advisor123', 'student123'].includes(requestedPassword) ? requestedPassword : generateTemporaryPassword())
    : requestedPassword || 'student123';
  const password_hash = await bcrypt.hash(newPassword, 10);

  const { error } = await supabase
    .from('users')
    .update({ password_hash, must_change_password: true })
    .eq('id', id);

  if (error) {
    return res.status(500).json({ error: 'Failed to reset student password.', details: error.message });
  }

  res.json({ success: true, message: 'Password reset successfully.', temporary_password: newPassword });
});

// ─── PATCH /api/admin/students/:id ───────────────────────────────────────────
router.patch('/students/:id', async (req, res) => {
  const { id } = req.params;
  const scope = await getAdminScope(req.user.id, req.user.role);

  // 1. Verify access if limited scope
  if (!scope.hasFullAccess) {
    const { data: currentStudent } = await supabase.from('students').select('class, batch').eq('user_id', id).single();
    if (!currentStudent || currentStudent.class !== scope.advisingClass || currentStudent.batch !== scope.advisingBatch) {
      return res.status(403).json({ error: 'You can only edit students within your assigned class.' });
    }
  }

  const profileUpdates = {};
  if (req.body.name !== undefined) profileUpdates.name = req.body.name.trim().toUpperCase();
  if (req.body.roll_no !== undefined) profileUpdates.roll_no = req.body.roll_no.trim().toUpperCase();
  if (req.body.reg_no !== undefined) {
    profileUpdates.reg_no = req.body.reg_no;
    const computedSection = getSectionFromRegisterNo(req.body.reg_no);
    if (computedSection) profileUpdates.class = computedSection;
  }
  
  if (scope.hasFullAccess) {
    if (req.body.class !== undefined) profileUpdates.class = req.body.class;
    if (req.body.batch !== undefined) profileUpdates.batch = req.body.batch;
  }

  if (req.body.date_of_birth !== undefined) profileUpdates.date_of_birth = req.body.date_of_birth;
  profileUpdates.updated_at = new Date().toISOString();

  const { data: profile, error: pErr } = await supabase
    .from('students')
    .update(profileUpdates)
    .eq('user_id', id)
    .select()
    .single();

  if (pErr) {
    if (pErr.code === '23505') return res.status(409).json({ error: 'Roll No already in use.' });
    return res.status(500).json({ error: 'Failed to update student.', details: pErr.message });
  }

  // Clear cache for admin students
  await cache.delPrefix('admin:students:');
  await cache.delPrefix('leaderboard:');
  await cache.delPrefix('users:');

  res.json({ ...profile, id, user_id: id });
});

// ─── DELETE /api/admin/students/:id ──────────────────────────────────────────
router.delete('/students/:id', async (req, res) => {
  const { id } = req.params;
  const scope = await getAdminScope(req.user.id, req.user.role);

  const { data: currentStudent } = await supabase
    .from('students')
    .select('user_id, roll_no, reg_no, class, batch')
    .eq('user_id', id)
    .maybeSingle();

  if (!scope.hasFullAccess) {
    if (!currentStudent || currentStudent.class !== scope.advisingClass || currentStudent.batch !== scope.advisingBatch) {
      return res.status(403).json({ error: 'You can only delete students within your assigned class.' });
    }
  }

  if (!currentStudent) {
    const { data: userExists } = await supabase.from('users').select('id').eq('id', id).maybeSingle();
    if (!userExists) return res.status(404).json({ error: 'Student not found.' });
  }

  // Delete academic records (cascades to semester & course results) and related data cleanly
  await supabase.from('academic_students').delete().eq('user_id', id);
  if (currentStudent?.roll_no) {
    await supabase.from('academic_students').delete().eq('roll_no', currentStudent.roll_no);
  }
  await supabase.from('student_platform_connections').delete().eq('user_id', id);
  await supabase.from('internship_applications').delete().eq('user_id', id);
  await supabase.from('notifications').delete().eq('recipient_id', id);

  // Deleting from users cascades to students, achievements, teams, team_members
  const { error } = await supabase.from('users').delete().eq('id', id);
  if (error) return res.status(500).json({ error: 'Failed to delete student.', details: error.message });

  // Clear caches across students, leaderboard, academics, platforms
  await cache.delPrefix('admin:students:');
  await cache.delPrefix('leaderboard:');
  await cache.delPrefix('users:');
  await cache.delPrefix('academics:');
  await cache.delPrefix('platforms:');

  res.json({ success: true, message: 'Student and all associated records deleted successfully.' });
});

// ─── Faculty Advisor Routes ──────────────────────────────────────────────────

// GET /api/admin/advisor/students - Get students in advisor's class
router.get('/advisor/students', facultyAdvisorMiddleware, async (req, res) => {
  const scope = await getAdminScope(req.user.id, req.user.role);
  if (scope.hasFullAccess) return res.status(403).json({ error: 'Use /admin/students for full access' });

  const { search } = req.query;

  let query = supabase
    .from('students')
    .select('user_id, name, roll_no, reg_no, class, batch, date_of_birth, year, github, linkedin, avatar_url')
    .eq('class', scope.advisingClass)
    .eq('batch', scope.advisingBatch)
    .order('name');

  if (search) query = query.ilike('name', `%${search}%`);

  const [pRes, aRes] = await Promise.all([
    query,
    supabase.from('achievements').select('user_id, points').eq('verified', true)
  ]);

  if (pRes.error) return res.status(500).json({ error: 'Failed to fetch students' });
  const profiles = pRes.data || [];
  const achs = aRes.data || [];

  if (!profiles.length) return res.json([]);

  const userIds = profiles.map(s => s.user_id);
  const achMap = {};
  for (const a of achs) {
    if (!achMap[a.user_id]) achMap[a.user_id] = { score: 0, count: 0 };
    achMap[a.user_id].score += a.points || 0;
    achMap[a.user_id].count++;
  }

  const { data: authRows } = await supabase
    .from('users')
    .select('id, email')
    .in('id', userIds);
  const emailMap = Object.fromEntries((authRows || []).map(u => [u.id, u.email]));

  const result = profiles.map(s => ({
    id: s.user_id,
    email: emailMap[s.user_id] || '',
    name: s.name,
    roll_no: s.roll_no,
    reg_no: s.reg_no,
    class: s.class,
    batch: s.batch,
    year: s.year,
    github: s.github,
    linkedin: s.linkedin,
    avatar_url: s.avatar_url,
    score: achMap[s.user_id]?.score || 0,
    achievement_count: achMap[s.user_id]?.count || 0,
  }));

  res.json(result);
});

function isMissingColumnError(error) {
  if (!error) return false;
  return error.code === '42703' || error.code === 'PGRST204' || (error.message && error.message.includes('Could not find'));
}

// GET /api/admin/advisor/achievements - Get pending achievements for advisor's students
router.get('/advisor/achievements', facultyAdvisorMiddleware, async (req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');

  const scope = await getAdminScope(req.user.id, req.user.role);

  // Get student IDs in advisor's class
  const { data: students } = await supabase
    .from('students')
    .select('user_id')
    .eq('class', scope.advisingClass)
    .eq('batch', scope.advisingBatch);

  if (!students?.length) return res.json([]);

  const studentIds = students.map(s => s.user_id);

  // Fetch pending achievements for these students
  let { data: achievements, error } = await supabase
    .from('achievements')
    .select('*')
    .in('user_id', studentIds)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: 'Failed to fetch achievements' });

  achievements = (achievements || []).filter(a => a.verified === false && (!a.status || a.status === 'pending') && (!a.description || !a.description.trim().toUpperCase().includes('[REJECTED:')));

  if (!achievements.length) return res.json([]);

  const { data: studentProfiles } = await supabase
    .from('students')
    .select('user_id, name, roll_no, class, batch')
    .in('user_id', studentIds);

  const profileMap = Object.fromEntries((studentProfiles || []).map(s => [s.user_id, s]));
  const result = achievements.map(a => ({
    ...a,
    students: profileMap[a.user_id] || null
  }));

  res.json(result);
});

// PATCH /api/admin/advisor/achievements/:id - Approve or reject achievement
router.patch('/advisor/achievements/:id', facultyAdvisorMiddleware, async (req, res) => {
  const { id } = req.params;
  const { action, rejection_reason } = req.body; // 'approve', 'verify', or 'reject'

  const scope = await getAdminScope(req.user.id, req.user.role);

  // Verify the achievement belongs to a student in advisor's class
  const { data: achievement } = await supabase
    .from('achievements')
    .select('user_id, verified')
    .eq('id', id)
    .single();

  if (!achievement) return res.status(404).json({ error: 'Achievement not found' });

  // Check if student is in advisor's class
  const { data: student } = await supabase
    .from('students')
    .select('class, batch')
    .eq('user_id', achievement.user_id)
    .single();

  if (!student || student.class !== scope.advisingClass || student.batch !== scope.advisingBatch) {
    return res.status(403).json({ error: 'Not authorized to modify this achievement' });
  }

  if (action === 'verify' || action === 'approve') {
    const updatePayload = {
      status: 'approved',
      verified: true,
      reviewed_by: req.user.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: null
    };

    let { error } = await supabase
      .from('achievements')
      .update(updatePayload)
      .eq('id', id);

    if (isMissingColumnError(error)) {
      const fallback = await supabase.from('achievements').update({ verified: true }).eq('id', id);
      error = fallback.error;
    }

    if (error) return res.status(500).json({ error: 'Failed to verify achievement' });
    
    // Refresh caches
    await cache.flush();

    return res.json({ message: 'Achievement verified successfully' });
  }

  if (action === 'reject') {
    if (!rejection_reason || !rejection_reason.trim()) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    const updatePayload = {
      status: 'rejected',
      verified: false,
      rejection_reason: rejection_reason.trim(),
      reviewed_by: req.user.id,
      reviewed_at: new Date().toISOString()
    };

    let { error } = await supabase
      .from('achievements')
      .update(updatePayload)
      .eq('id', id);

    if (isMissingColumnError(error)) {
      const { data: ach } = await supabase.from('achievements').select('description').eq('id', id).maybeSingle();
      let existingDesc = ach?.description || '';
      if (existingDesc.trim().toUpperCase().includes('[REJECTED:')) {
        const match = existingDesc.match(/^\[REJECTED:\s*[\s\S]*?\]\s*(.*)$/i);
        if (match) existingDesc = match[1] || '';
      }
      const cleanDesc = `[REJECTED: ${rejection_reason.trim()}] ${existingDesc}`.trim();

      let fallback = await supabase
        .from('achievements')
        .update({ status: 'rejected', verified: false, description: cleanDesc })
        .eq('id', id);

      if (isMissingColumnError(fallback.error)) {
        fallback = await supabase
          .from('achievements')
          .update({ verified: false, description: cleanDesc })
          .eq('id', id);
      }
      error = fallback.error;
    }

    if (error) return res.status(500).json({ error: 'Failed to reject achievement' });

    await cache.flush();

    return res.json({ message: 'Achievement rejected successfully' });
  }

  res.status(400).json({ error: 'Invalid action. Use "approve" or "reject"' });
});

// ─── Admin: Faculty Management (HOD / Admin only) ────────────────────────────

// GET /api/admin/faculty - List all faculty
router.get('/faculty', hodMiddleware, async (req, res) => {
  const cacheKey = 'admin:faculty';
  let cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  let { data: profiles, error } = await supabase
    .from('faculty')
    .select('user_id, name, designation, department, avatar_url, advising_class, advising_batch, is_hod')
    .order('name');

  if (error && (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('is_hod'))) {
    const fallback = await supabase
      .from('faculty')
      .select('user_id, name, designation, department, avatar_url, advising_class, advising_batch')
      .order('name');
    profiles = fallback.data;
    error = fallback.error;
  }

  if (error || !profiles) return res.status(500).json({ error: 'Failed to fetch faculty.', details: error?.message });

  const userIds = profiles.map(f => f.user_id);
  let authMap = {};
  if (userIds.length > 0) {
    let { data: authRows, error: aErr } = await supabase.from('users').select('id, email, role, is_hod').in('id', userIds);
    if (aErr && (aErr.code === '42703' || aErr.code === 'PGRST204' || aErr.message?.includes('is_hod'))) {
      const fallback = await supabase.from('users').select('id, email, role').in('id', userIds);
      authRows = fallback.data;
    }
    authMap = Object.fromEntries((authRows || []).map(u => [u.id, u]));
  }

  const result = profiles.map(f => {
    const userObj = authMap[f.user_id];
    const isHod = Boolean(
      f.is_hod ||
      userObj?.is_hod ||
      (f.designation && f.designation.toUpperCase() === 'HOD') ||
      userObj?.role === 'admin'
    );
    return {
      id: f.user_id,
      ...f,
      email: userObj?.email || '',
      role: userObj?.role || 'faculty',
      is_hod: isHod
    };
  });

  await cache.set(cacheKey, result, 1800);
  res.json(result);
});

// POST /api/admin/faculty - Add new faculty (HOD / Admin only)
router.post('/faculty', hodMiddleware, async (req, res) => {
  const { name, email, designation, department, advising_class, advising_batch, is_hod } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });

  const requestedPassword = req.body.password && String(req.body.password).trim();
  const tempPassword = process.env.NODE_ENV === 'production' && ['admin123', 'advisor123', 'student123'].includes(requestedPassword)
    ? generateTemporaryPassword()
    : requestedPassword || generateTemporaryPassword();
  const password_hash = await bcrypt.hash(tempPassword, 10);

  // 1. Create user
  let userPayload = { email: email.trim().toLowerCase(), password_hash, role: 'faculty' };
  let { data: newUser, error: uErr } = await supabase
    .from('users')
    .insert({ ...userPayload, is_hod: !!is_hod, must_change_password: true })
    .select('id')
    .single();

  if (uErr && (uErr.code === '42703' || uErr.code === 'PGRST204' || uErr.message?.includes('is_hod') || uErr.message?.includes('must_change_password'))) {
    const fallback = await supabase
      .from('users')
      .insert(userPayload)
      .select('id')
      .single();
    newUser = fallback.data;
    uErr = fallback.error;
  }

  if (uErr || !newUser) {
    if (uErr?.code === '23505') return res.status(409).json({ error: 'A user with this email already exists.' });
    return res.status(500).json({ error: 'Failed to create user.', details: uErr?.message });
  }

  // 2. Create faculty profile
  let facultyPayload = {
    user_id: newUser.id,
    name: name.trim().toUpperCase(),
    designation: designation?.trim() || 'Faculty',
    department: department?.trim() || 'CSE',
    advising_class: advising_class || null,
    advising_batch: advising_batch || null
  };

  let { data: profile, error: pErr } = await supabase
    .from('faculty')
    .insert({ ...facultyPayload, is_hod: !!is_hod })
    .select()
    .single();

  if (pErr && (pErr.code === '42703' || pErr.code === 'PGRST204' || pErr.message?.includes('is_hod'))) {
    const fallback = await supabase
      .from('faculty')
      .insert(facultyPayload)
      .select()
      .single();
    profile = fallback.data;
    pErr = fallback.error;
  }

  if (pErr) {
    await supabase.from('users').delete().eq('id', newUser.id);
    return res.status(500).json({ error: 'Failed to create faculty profile.', details: pErr.message });
  }

  // Clear cache
  await cache.del('admin:faculty');

  // Return temporary password ONCE to authorized admin/HOD at account creation
  res.status(201).json({ ...profile, id: newUser.id, user_id: newUser.id, email, temporary_password: tempPassword });
});

// PATCH /api/admin/faculty/:id - Update faculty (HOD / Admin only)
router.patch('/faculty/:id', hodMiddleware, async (req, res) => {
  const { id } = req.params;
  const { designation, department, advising_class, advising_batch, is_hod } = req.body;
  const updates = {};
  if (designation !== undefined) updates.designation = designation;
  if (department !== undefined) updates.department = department;
  if (advising_class !== undefined) updates.advising_class = advising_class || null;
  if (advising_batch !== undefined) updates.advising_batch = advising_batch || null;

  if (Object.keys(updates).length > 0) {
    let { error } = await supabase.from('faculty').update(updates).eq('user_id', id);
    if (error) return res.status(500).json({ error: 'Failed to update faculty.', details: error.message });
  }

  // Also update is_hod in users table if provided
  if (is_hod !== undefined) {
    const { error: fErr } = await supabase.from('faculty').update({ is_hod: !!is_hod }).eq('user_id', id);
    if (fErr && (fErr.code === '42703' || fErr.code === 'PGRST204')) {
      // Ignore if is_hod column does not exist on faculty table
    }
    const { error: uErr } = await supabase.from('users').update({ is_hod: !!is_hod }).eq('id', id);
    if (uErr && (uErr.code === '42703' || uErr.code === 'PGRST204')) {
      // Ignore if is_hod column does not exist on users table
    }
  }

  // Clear cache
  await cache.del('admin:faculty');

  res.json({ success: true });
});

// DELETE /api/admin/faculty/:id - Delete faculty (Admin only)
router.delete('/faculty/:id', strictAdminMiddleware, async (req, res) => {
  const { id } = req.params;

  // 1. Self-deletion protection
  if (id === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }

  // 2. Try RPC first if available
  const { data: rpcRes, error: rpcErr } = await supabase.rpc('delete_faculty_member', { p_target_user_id: id });

  if (!rpcErr && rpcRes) {
    if (rpcRes.success) {
      await cache.del('admin:faculty');
      await cache.delPrefix('admin:students:');
      return res.json({ message: rpcRes.message || 'Faculty deleted successfully.' });
    }
    const statusCode = rpcRes.code === 'NOT_FOUND' ? 404 : (rpcRes.code?.startsWith('FORBIDDEN') ? 403 : 400);
    return res.status(statusCode).json({ error: rpcRes.message });
  }

  // 3. FALLBACK: Server-Side Deletion Service if RPC is unavailable (PGRST202 or 42883)
  if (rpcErr && (rpcErr.code === 'PGRST202' || rpcErr.code === '42883' || rpcErr.message?.includes('could not find the function'))) {
    // Verify target user role & existence in users table
    const { data: targetUser, error: userFetchErr } = await supabase
      .from('users')
      .select('id, role')
      .eq('id', id)
      .single();

    if (userFetchErr || !targetUser) {
      return res.status(404).json({ error: 'Target user not found.' });
    }

    if (targetUser.role === 'admin') {
      return res.status(403).json({ error: 'Cannot delete an administrator account.' });
    }

    if (targetUser.role !== 'faculty') {
      return res.status(403).json({ error: 'Target user is not a faculty member.' });
    }

    // Unlink achievements approved by this faculty (approved_by = NULL)
    await supabase
      .from('achievements')
      .update({ approved_by: null })
      .eq('approved_by', id);

    // Delete faculty profile by user_id
    const { error: facDelErr } = await supabase
      .from('faculty')
      .delete()
      .eq('user_id', id);

    if (facDelErr) {
      return res.status(500).json({ error: 'Failed to delete faculty record.', details: facDelErr.message });
    }

    // Delete user account by id
    const { error: userDelErr } = await supabase
      .from('users')
      .delete()
      .eq('id', id);

    if (userDelErr) {
      return res.status(500).json({ error: 'Failed to delete user account.', details: userDelErr.message });
    }

    await cache.del('admin:faculty');
    return res.json({ success: true, message: 'Faculty deleted successfully.' });
  }

  return res.status(500).json({ error: 'Failed to delete faculty member.', details: rpcErr?.message });
});

// ─── Admin Overview ────────────────────────────────────────────────────────
router.get('/overview', hodMiddleware, async (req, res) => {
  let { data: allUnapproved } = await supabase.from('achievements').select('*').eq('verified', false);
  const pendingAchievements = (allUnapproved || []).filter(a => (!a.status || a.status === 'pending') && (!a.description || !a.description.trim().toUpperCase().includes('[REJECTED:'))).length;

  const [{ count: totalStudents }, { count: totalFaculty }, { count: totalAchievements }] = await Promise.all([
    supabase.from('students').select('*', { count: 'exact', head: true }),
    supabase.from('faculty').select('*', { count: 'exact', head: true }),
    supabase.from('achievements').select('*', { count: 'exact', head: true }).eq('verified', true),
  ]);

  // Top performing classes
  const { data: classStats } = await supabase
    .from('students')
    .select('class, batch, score, achievement_count')
    .order('score', { ascending: false });

  const classMap = {};
  for (const s of classStats || []) {
    const key = `${s.class}-${s.batch}`;
    if (!classMap[key]) classMap[key] = { class: s.class, batch: s.batch, students: 0, totalScore: 0, totalAchievements: 0 };
    classMap[key].students++;
    classMap[key].totalScore += s.score || 0;
    classMap[key].totalAchievements += s.achievement_count || 0;
  }

  const topClasses = Object.values(classMap)
    .map(c => ({ ...c, avgScore: Math.round(c.totalScore / c.students) }))
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 5);

  // Recent activity
  const { data: recentAchievements } = await supabase
    .from('achievements')
    .select('id, title, type, points, status, created_at, students(name, roll_no, class, batch)')
    .order('created_at', { ascending: false })
    .limit(10);

  res.json({
    stats: {
      totalStudents: totalStudents || 0,
      totalFaculty: totalFaculty || 0,
      totalAchievements: totalAchievements || 0,
      pendingApprovals: pendingAchievements || 0
    },
    topClasses,
    recentAchievements: recentAchievements || []
  });
});

// ─── Advisor Dashboard ─────────────────────────────────────────────────────
router.get('/advisor/dashboard', facultyAdvisorMiddleware, async (req, res) => {
  const { advising_class, advising_batch } = req.user;

  // Get all students in the class
  const { data: students, error: sErr } = await supabase
    .from('students')
    .select('user_id, name, roll_no, score, achievement_count')
    .eq('class', advising_class)
    .eq('batch', advising_batch)
    .order('score', { ascending: false });

  if (sErr) return res.status(500).json({ error: 'Failed to fetch students' });

  // Get pending achievements for this class
  const studentIds = (students || []).map(s => s.user_id);
  let pending = [];

  if (studentIds.length > 0) {
    const { data: achData } = await supabase
      .from('achievements')
      .select('*')
      .in('user_id', studentIds)
      .order('created_at', { ascending: false });

    pending = (achData || []).filter(a => a.verified === false && (!a.status || a.status === 'pending') && (!a.description || !a.description.trim().toUpperCase().includes('[REJECTED:')));
  }

  // Get class stats
  const { data: stats } = await supabase
    .from('students')
    .select('score, achievement_count')
    .eq('class', advising_class)
    .eq('batch', advising_batch);

  const totalStudents = stats?.length || 0;
  const totalPoints = stats?.reduce((sum, s) => sum + (s.score || 0), 0) || 0;
  const totalAchievements = stats?.reduce((sum, s) => sum + (s.achievement_count || 0), 0) || 0;
  const avgScore = totalStudents ? Math.round(totalPoints / totalStudents) : 0;

  res.json({
    class: advising_class,
    batch: advising_batch,
    stats: {
      totalStudents,
      totalPoints,
      totalAchievements,
      avgScore,
      pendingCount: pending?.length || 0
    },
    topStudents: students?.slice(0, 5) || [],
    pendingAchievements: pending || []
  });
});

// POST /api/admin/notify & /api/admin/announcements - Broadcast announcement (Admin/HOD only)
const announcementsRouter = require('./announcements');

const handleCreateAnnouncement = async (req, res, next) => {
  req.url = '/';
  return announcementsRouter(req, res, next);
};

const handleDeleteAnnouncement = async (req, res, next) => {
  return announcementsRouter(req, res, next);
};

router.post('/notify', hodMiddleware, handleCreateAnnouncement);
router.post('/announcements', hodMiddleware, handleCreateAnnouncement);
router.delete('/notify/:id', hodMiddleware, handleDeleteAnnouncement);
router.delete('/announcements/:id', hodMiddleware, handleDeleteAnnouncement);

// ─── Admin: Clear Cache ──────────────────────────────────────────────────────
router.post('/clear-cache', hodMiddleware, async (req, res) => {
  await cache.flush();
  res.json({ message: 'Cache cleared successfully' });
});

module.exports = router;
