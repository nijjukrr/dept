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

// Trust proxy topology configuration: defaults to false in unconfigured local/dev mode to prevent synthetic header spoofing.
// In Staging/Production environments behind PaaS load balancers (e.g. Render / Cloudflare / Nginx), set TRUST_PROXY=1 in env.
const trustProxyVal = process.env.TRUST_PROXY
  ? (process.env.TRUST_PROXY === 'true' ? 1 : process.env.TRUST_PROXY === 'false' ? false : (isNaN(process.env.TRUST_PROXY) ? process.env.TRUST_PROXY : parseInt(process.env.TRUST_PROXY)))
  : false;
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

// Routes
const asRouter = (loadedModule) => loadedModule.router || loadedModule.default || loadedModule;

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
    const { supabase } = require('./db/supabase');
    const { error } = await supabase.from('users').select('id').limit(1);
    if (error) throw error;
    res.json({ status: 'OK', database: 'OK', timestamp: new Date().toISOString() });
  } catch (error) {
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
