require('dotenv').config();
// A pilot preview must use its own records and session signing key.
if (process.env.VERCEL_GIT_COMMIT_REF === 'staging/department-pilot') {
  const { PILOT_SUPABASE_URL, PILOT_SUPABASE_SECRET_KEY, PILOT_JWT_SECRET } = process.env;
  if (!PILOT_SUPABASE_URL || !PILOT_SUPABASE_SECRET_KEY || !PILOT_JWT_SECRET ||
      PILOT_SUPABASE_URL === process.env.SUPABASE_URL || PILOT_JWT_SECRET === process.env.JWT_SECRET) {
    throw new Error('Configure an isolated pilot database and session secret before starting the preview.');
  }
  process.env.SUPABASE_URL = process.env.PLATFORM_SUPABASE_URL = PILOT_SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SECRET_KEY = PILOT_SUPABASE_SECRET_KEY;
  process.env.PLATFORM_SUPABASE_SERVICE_ROLE_KEY = PILOT_SUPABASE_SECRET_KEY;
  process.env.JWT_SECRET = PILOT_JWT_SECRET;
  delete process.env.REDIS_URL;
}
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=()');
  next();
});

if (process.env.NODE_ENV === 'production') {
  if (!process.env.FRONTEND_URL) {
    console.warn('⚠️  [CORS] FRONTEND_URL is not set in production; cross-origin requests will be denied.');
  }
  if (!process.env.REDIS_URL) {
    console.warn('⚠️  [REDIS] REDIS_URL is not set; rate limiting & caches use local process memory.');
  }
}

// Vercel runs Express behind one trusted proxy hop. Local servers keep direct
// connections unless TRUST_PROXY explicitly overrides the topology.
const trustProxyVal = process.env.TRUST_PROXY
  ? (process.env.TRUST_PROXY === 'true' ? 1 : process.env.TRUST_PROXY === 'false' ? false : (isNaN(process.env.TRUST_PROXY) ? process.env.TRUST_PROXY : parseInt(process.env.TRUST_PROXY)))
  : (process.env.VERCEL ? 1 : false);
app.set('trust proxy', trustProxyVal);

const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map(s => s.trim()).filter(Boolean)
  : [];
const isDev = process.env.NODE_ENV !== 'production';

app.use(cors((req, callback) => {
  const origin = req.header('Origin');
  const forwardedProtocol = req.header('x-forwarded-proto');
  const protocol = forwardedProtocol ? forwardedProtocol.split(',')[0].trim() : req.protocol;
  const sameOrigin = `${protocol}://${req.get('host')}`;
  const allowOrigin = !origin
    || origin === sameOrigin
    || allowedOrigins.includes(origin)
    || isDev;

  callback(null, {
    origin: allowOrigin,
    credentials: true
  });
}));

app.use(express.json({ limit: '2mb' }));

// Demo sessions can browse the real portal, but cannot change department records.
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path === '/auth/demo') return next();
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (token) {
    try {
      const { JWT_SECRET } = require('./config/jwt');
      if (require('jsonwebtoken').verify(token, JWT_SECRET).demo === true) {
        return res.status(403).json({ error: 'Demo sessions are read-only.' });
      }
    } catch { /* The route handles invalid tokens. */ }
  }
  next();
});

const { loginIpLimiter } = require('./middleware/rateLimiter');
const { supabase } = require('./db/supabase.cjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config/jwt');

app.post('/api/auth/demo', loginIpLimiter, async (req, res) => {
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

// Routes
const asRouter = (loadedModule) => {
  let candidate = loadedModule;
  for (let depth = 0; depth < 4 && typeof candidate !== 'function'; depth++) {
    candidate = candidate?.router || candidate?.default;
  }
  if (typeof candidate !== 'function') throw new TypeError(`Invalid route module: ${Object.keys(loadedModule || {}).join(', ')}`);
  return candidate;
};

app.use('/api/auth', asRouter(require('./routes/auth')));
app.use('/api/users', asRouter(require('./routes/users')));
app.use('/api/achievements', asRouter(require('./routes/achievements')));
app.use('/api/leaderboard', asRouter(require('./routes/leaderboard')));
app.use('/api/teams', asRouter(require('./routes/teams')));
app.use('/api/updates', asRouter(require('./routes/updates')));
app.use('/api/admin', asRouter(require('./routes/admin')));
app.use('/api/uploads', asRouter(require('./routes/uploads')));
app.use('/api/platforms', asRouter(require('./routes/platforms')));
app.use('/api/academics', asRouter(require('./routes/academics')));
app.use('/api/od', asRouter(require('./routes/od')));
app.use('/api/notifications', asRouter(require('./routes/notifications')));
app.use('/api/placement-prep', asRouter(require('./routes/placementPrep')));

app.get('/api/health', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const { supabase } = require('./db/supabase.cjs');
    const { error } = await supabase.from('users').select('id').limit(1);
    if (error) throw error;
    res.json({ status: 'OK', database: 'OK', timestamp: new Date().toISOString() });
  } catch (error) {
    const dbModule = require('./db/supabase.cjs');
    console.error('Database module export keys:', Object.keys(dbModule || {}), 'default keys:', Object.keys(dbModule?.default || {}));
    console.error('Health check failed:', error.message);
    res.status(503).json({ status: 'UNAVAILABLE', database: 'UNAVAILABLE', timestamp: new Date().toISOString() });
  }
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║   SIET CSE Department Portal API     ║');
    console.log('║   Sri Shakthi Institute, Coimbatore   ║');
    console.log(`║   Running on http://localhost:${PORT}    ║`);
    console.log('╚════════════════════════════════════════╝\n');
  });
}

module.exports = app;
