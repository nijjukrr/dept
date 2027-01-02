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

app.use('/api/knowledge/upload', require('./middleware/auth').authMiddleware, express.json({limit:'14mb'}));
app.use(express.json({ limit: '2mb' }));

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
// Password-free lookups use public providers only. Never read or write college profiles.
const publicProfiles = new Map([
  ['leetcode', require('./platforms/leetcodeAdapter').fetchLeetCodeUser],
  ['geeksforgeeks', require('./platforms/geeksforgeeksAdapter').fetchGFGUser],
  ['codeforces', require('./platforms/codeforcesAdapter').fetchCodeforcesUser],
  ['hackerrank', require('./platforms/hackerRankAdapter').fetchHackerRankUser],
]);
const publicFields = ['totalSolved','easySolved','mediumSolved','hardSolved','solvedProblems',
  'rating','maxRating','rank','score','instituteRank','streak','badgesCount','level','createdYear'];
app.post('/api/public/platform-stats', require('express-rate-limit').rateLimit({
  windowMs:60000, limit:12, standardHeaders:true, legacyHeaders:false,
}), async (req,res) => {
  res.set('Cache-Control','no-store');
  const {code,handle} = req.body || {};
  const lookup = publicProfiles.get(code);
  if (!lookup || typeof handle !== 'string' || !/^[\w-][\w.-]{0,79}$/.test(handle)) {
    return res.sendStatus(400);
  }
  try {
    const result = await lookup(handle);
    if (!result.found) return res.sendStatus(result.isOutage ? 503 : 404);
    const metrics = Object.fromEntries(publicFields.map(key=>[key,result.metrics[key]]));
    const score = require('./services/competitiveScoreService').calculatePlatformScore(metrics);
    return res.json({metrics,score});
  } catch {
    return res.sendStatus(503);
  }
});
app.use('/api/public/job-import', require('./routes/publicJob').router);
app.get('/api/public/opportunities', async (req, res, next) => {
  try {
    const { getLiveData } = require('./services/liveData');
    const { hackathons, internships, jobs, lastFetch } = await getLiveData();
    res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.json({ hackathons, internships, jobs: jobs.filter(job => job.source !== 'curated_fallback'),
      lastUpdated: new Date(lastFetch).toISOString() });
  } catch (error) {
    next(error);
  }
});
const { authMiddleware } = require('./middleware/auth');
app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  res.set('Cache-Control', 'private, no-store');
  return authMiddleware(req, res, next);
});
app.use('/api/users', asRouter(require('./routes/users')));
app.use('/api/achievements', asRouter(require('./routes/achievements')));
app.use('/api/leaderboard', asRouter(require('./routes/leaderboard')));
app.use('/api/teams', asRouter(require('./routes/teams')));
app.use('/api/campus-events', asRouter(require('./routes/campusEvents')));
app.use('/api/attendance', require('./routes/attendance')({authMiddleware, supabase:require('./db/supabase').supabase}));
// Keep the optional local assistant out of startup on hosts without its database.
if (process.env.KNOWLEDGE_DATABASE_URL) {
  app.use('/api/knowledge', asRouter(require('./routes/knowledge'))({ authMiddleware }));
} else {
  app.use('/api/knowledge', (req, res) =>
    res.status(503).json({ error: 'Connect the knowledge database to enable this library.' }));
}
app.use('/api/career', asRouter(require('./routes/career'))({
  authMiddleware, supabase: require('./db/supabase').supabase,
}));
app.use('/api/timeline', asRouter(require('./routes/timeline')));
app.use('/api/updates', asRouter(require('./routes/updates')));
app.use('/api/admin', asRouter(require('./routes/admin')));
app.use('/api/uploads', asRouter(require('./routes/uploads')));
app.use('/api/platforms', asRouter(require('./routes/platforms')));
app.use('/api/academics', asRouter(require('./routes/academics')));
app.use('/api/od', asRouter(require('./routes/od')));
app.use('/api/od-applications', asRouter(require('./routes/odApplications')));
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
