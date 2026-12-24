const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { supabase } = require('../db/supabase');
const { JWT_SECRET } = require('../config/jwt');
const ALLOWED_CLASSES = new Set(['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E']);

const LOGIN_ALIASES = {
  admin: 'admin@cse.portal',
  'advisor-a': 'advisor-a@cse.portal',
  'advisor-b': 'advisor-b@cse.portal',
  'advisor-c': 'advisor-c@cse.portal',
  'advisor-d': 'advisor-d@cse.portal',
  'advisor-e': 'advisor-e@cse.portal',
  student: '714025104001',
};

// Precomputed dummy hash for timing-attack mitigation on non-existent accounts
// Cost factor 10 matching standard user password hash, does not correspond to any valid account
const DUMMY_HASH = bcrypt.hashSync('inceptron_dummy_password_protection_hash_2026', 10);

// ─── POST /api/auth/register ──────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PUBLIC_REGISTRATION !== 'true') {
    return res.status(403).json({ error: 'Public self-registration is disabled. Contact your Class Advisor or HOD.' });
  }

  const { name, roll_no, reg_no, year, class: cls, batch, email, password, github, linkedin, bio } = req.body;

  if (!name || !roll_no || !year || !cls || !email || !password) {
    return res.status(400).json({ error: 'All required fields must be filled.' });
  }
  if (!ALLOWED_CLASSES.has(cls)) {
    return res.status(400).json({ error: 'Invalid class section. Choose CSE-A through CSE-E.' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  // Check if email already in users or roll_no already in students
  const [{ data: existingEmail }, { data: existingRoll }] = await Promise.all([
    supabase.from('users').select('id').ilike('email', email).maybeSingle(),
    supabase.from('students').select('user_id').eq('roll_no', roll_no.toUpperCase()).maybeSingle(),
  ]);

  if (existingEmail) return res.status(409).json({ error: 'Email already registered.' });
  if (existingRoll) return res.status(409).json({ error: 'Roll number already registered.' });

  const password_hash = bcrypt.hashSync(password, 10);

  // 1. Insert auth record
  const { data: newUser, error: userErr } = await supabase
    .from('users')
    .insert({ email: email.toLowerCase(), password_hash, role: 'student' })
    .select('id, email, role, created_at')
    .single();

  if (userErr || !newUser) {
    console.error('Account creation request failed');
    return res.status(500).json({ error: 'Failed to create account.' });
  }

  // 2. Insert student profile
  const derivedBatch = batch || (parseInt(year) === 2 ? '2025-2029' : parseInt(year) === 1 ? '2026-2030' : '2025-2029');
  const { error: profileErr } = await supabase.from('students').insert({
    user_id: newUser.id,
    name: name.trim().toUpperCase(),
    roll_no: roll_no.trim().toUpperCase(),
    reg_no: reg_no ? String(reg_no).trim() : null,
    year: parseInt(year),
    class: cls,
    batch: derivedBatch,
    github: github || null,
    linkedin: linkedin || null,
    bio: bio || null,
  });

  if (profileErr) {
    // Rollback: delete the user
    await supabase.from('users').delete().eq('id', newUser.id);
    console.error('Profile creation request failed');
    return res.status(500).json({ error: 'Failed to create profile.' });
  }

  const token = jwt.sign({ id: newUser.id, email: newUser.email, role: 'student' }, JWT_SECRET, { expiresIn: '7d' });

  res.status(201).json({
    token,
    user: {
      id: newUser.id,
      email: newUser.email,
      role: 'student',
      is_admin: false,
      name: name.trim().toUpperCase(),
      roll_no: roll_no.trim().toUpperCase(),
      year: parseInt(year),
      class: cls,
    },
  });
});

const { loginIpLimiter, loginIdentifierLimiter } = require('../middleware/rateLimiter');

router.post('/demo', loginIpLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const role = String(req.body?.role || '').toLowerCase();
  if (!['hod', 'advisor', 'student'].includes(role)) return res.status(400).json({ error: 'Choose a demo role.' });

  try {
    let account;
    let profile;
    if (role === 'student') {
      const { data: students, error } = await supabase.from('students').select('user_id, name, roll_no, reg_no, year, class, class_teacher, batch, avatar_url').limit(30);
      if (error) throw error;
      for (const student of students || []) {
        const result = await supabase.from('users').select('id, email, role').eq('id', student.user_id).maybeSingle();
        if (result.data?.role === 'student') {
          account = result.data;
          profile = student;
          break;
        }
      }
    } else {
      const targetRole = role === 'hod' ? 'admin' : 'faculty';
      const { data: accounts, error } = await supabase.from('users').select('id, email, role').eq('role', targetRole).limit(20);
      if (error) throw error;
      for (const candidate of accounts || []) {
        const { data: faculty } = await supabase.from('faculty').select('name, designation, department, avatar_url, advising_class, advising_batch, is_hod').eq('user_id', candidate.id).maybeSingle();
        if (role === 'hod' || (faculty?.advising_class && !faculty?.is_hod)) {
          account = candidate;
          profile = faculty || {};
          break;
        }
      }
    }
    if (!account || !profile) return res.status(503).json({ error: 'This demo role is not configured yet.' });
    const token = jwt.sign({ id: account.id, email: account.email, role: account.role, demo: true }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ token, user: {
      id: account.id, email: account.email, role: account.role,
      is_admin: account.role !== 'student', is_hod: role === 'hod',
      must_change_password: false, is_demo: true, ...profile,
    } });
  } catch (error) {
    console.error('Demo sign-in failed:', error);
    res.status(503).json({ error: 'Demo sign-in is temporarily unavailable.' });
  }
});

// Activation links are sent individually after an official address has been verified.
router.post('/activate', loginIpLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { token, password } = req.body || {};
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) || typeof password !== 'string' || password.length < 12 || ['admin123', 'advisor123', 'student123'].includes(password)) {
    return res.status(400).json({ error: 'Use a valid activation link and a new password of at least 12 characters.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const { data: invitation, error: lookupError } = await supabase.from('account_activation_tokens')
    .select('id,user_id').eq('token_hash', tokenHash).is('used_at', null)
    .gt('expires_at', new Date().toISOString()).maybeSingle();
  if (lookupError || !invitation) return res.status(400).json({ error: 'This activation link is invalid or expired.' });

  const { data: account } = await supabase.from('users').select('id,email_verified,must_change_password').eq('id', invitation.user_id).maybeSingle();
  if (!account?.email_verified || !account.must_change_password) return res.status(403).json({ error: 'This invitation is not available for this account.' });

  const { data: claimed, error: claimError } = await supabase.from('account_activation_tokens')
    .update({ used_at: new Date().toISOString() }).eq('id', invitation.id).is('used_at', null).select('id').maybeSingle();
  if (claimError || !claimed) return res.status(400).json({ error: 'This activation link has already been used.' });

  const passwordHash = await bcrypt.hash(password, 10);
  const { error: updateError } = await supabase.from('users')
    .update({ password_hash: passwordHash, must_change_password: false }).eq('id', invitation.user_id);
  if (updateError) {
    console.error('Activation password update failed:', updateError.message);
    return res.status(500).json({ error: 'Activation could not be completed. Contact the CSE Admin for a new link.' });
  }

  res.json({ success: true, message: 'Account activated. Sign in with your new password.' });
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
router.post('/login', loginIpLimiter, loginIdentifierLimiter, async (req, res) => {
  const { email, identifier: reqId, roll_no, reg_no, username, password } = req.body;
  const rawIdentifier = email || reqId || roll_no || reg_no || username;
  if (!rawIdentifier || !password) return res.status(400).json({ error: 'Identifier and password required.' });
  if (process.env.NODE_ENV === 'production' && ['admin123', 'advisor123', 'student123'].includes(password)) {
    return res.status(401).json({ error: 'This temporary password has expired. Contact your administrator.' });
  }

  const rawTrimmed = String(rawIdentifier).trim();
  const identifier = LOGIN_ALIASES[rawTrimmed.toLowerCase()] || rawTrimmed;
  if (identifier.length > 256) {
    return res.status(400).json({ error: 'Identifier exceeds maximum allowed length of 256 characters.' });
  }
  console.log('Login attempt received');

  const findUserWithFallback = async (queryFn) => {
    let { data, error } = await queryFn(supabase.from('users').select('id, email, password_hash, role, must_change_password')).maybeSingle();
    if (error && (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('must_change_password'))) {
      const fallback = await queryFn(supabase.from('users').select('id, email, password_hash, role')).maybeSingle();
      data = fallback.data;
    }
    return data;
  };

  let authUser = null;

  // 1. Try to find by email directly in 'users' table
  const byEmail = await findUserWithFallback(q => q.ilike('email', identifier.toLowerCase()));

  if (byEmail) {
    authUser = byEmail;
  } else {
    const lookupKey = identifier.replace(/@cse\.portal$/i, '').trim();
    // 2. Try to find by roll_no in 'students' table
    const { data: byRollNo } = await supabase
      .from('students')
      .select('user_id')
      .ilike('roll_no', lookupKey.toUpperCase())
      .maybeSingle();

    if (byRollNo) {
      authUser = await findUserWithFallback(q => q.eq('id', byRollNo.user_id));
    } else {
      // 3. Try to find by reg_no in 'students' table
      const { data: byRegNo } = await supabase
        .from('students')
        .select('user_id')
        .ilike('reg_no', lookupKey)
        .maybeSingle();

      if (byRegNo) {
        authUser = await findUserWithFallback(q => q.eq('id', byRegNo.user_id));
      }
    }
  }

  if (!authUser) {
    console.warn('Login failed: user not found');
    bcrypt.compareSync(password, DUMMY_HASH);
    return res.status(401).json({ error: 'Invalid identifier or password.' });
  }

  if (!bcrypt.compareSync(password, authUser.password_hash)) {
    console.warn('Login failed: incorrect password');
    return res.status(401).json({ error: 'Invalid identifier or password.' });
  }
  console.log('Login successful');

  // Fetch profile based on role
  let profile = {};
  if (authUser.role === 'student') {
    const { data } = await supabase
      .from('students')
      .select('name, roll_no, reg_no, year, class, class_teacher, batch, date_of_birth, bio, github, linkedin, avatar_url, phone')
      .eq('user_id', authUser.id)
      .maybeSingle();
    profile = data || {};
  } else {
    const { data } = await supabase
      .from('faculty')
      .select('name, designation, department, avatar_url, advising_class, advising_batch, is_hod')
      .eq('user_id', authUser.id)
      .maybeSingle();
    profile = data || {};
  }

  const token = jwt.sign({ id: authUser.id, email: authUser.email, role: authUser.role }, JWT_SECRET, { expiresIn: '7d' });

  res.json({
    token,
    user: {
      id: authUser.id,
      email: authUser.email,
      role: authUser.role,
      is_admin: authUser.role !== 'student',
      is_hod: Boolean(profile.is_hod || authUser.role === 'admin' || profile.designation?.toUpperCase() === 'HOD'),
      must_change_password: Boolean(authUser.must_change_password),
      ...profile,
    },
  });
});

const { authMiddleware } = require('../middleware/auth');

// ─── POST /api/auth/change-password ───────────────────────────────────────────
router.post('/change-password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Both current password and new password are required.' });
  }
  if (newPassword.length < 12) {
    return res.status(400).json({ error: 'New password must be at least 12 characters long.' });
  }
  if (process.env.NODE_ENV === 'production' && ['admin123', 'advisor123', 'student123'].includes(newPassword)) {
    return res.status(400).json({ error: 'Choose a different password.' });
  }

  const { data: user, error: fetchErr } = await supabase
    .from('users')
    .select('id, email, password_hash')
    .eq('id', req.user.id)
    .single();

  if (fetchErr || !user) return res.status(404).json({ error: 'User not found.' });

  const isValid = bcrypt.compareSync(currentPassword, user.password_hash);
  if (!isValid) return res.status(401).json({ error: 'Current password is incorrect.' });
  if (bcrypt.compareSync(newPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Choose a different password.' });
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  const { error: updateErr } = await supabase
    .from('users')
    .update({ password_hash: newHash, must_change_password: false })
    .eq('id', req.user.id);

  if (updateErr) return res.status(500).json({ error: 'Failed to update password.' });

  res.json({ success: true, message: 'Password updated successfully.', must_change_password: false });
});

module.exports = router;
