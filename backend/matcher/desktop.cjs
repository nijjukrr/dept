/** Local workstation only. This launcher is deliberately separate from the public API. */
const express = require('express');
const { randomBytes, createHash } = require('node:crypto');
const { fork } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { request } = require('node:http');

const root = path.resolve(__dirname, '../..');
const work = path.join(root, 'scratch/matcher');
const dist = path.join(root, 'frontend/dist');
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const random = () => randomBytes(32).toString('hex');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const reject = (res, status, error) => res.status(status).json({ error });
const college = process.argv.includes('--college');
const external = process.argv.includes('--allow-fictional-cloud');
const dir = path.join(work, 'private');
const sessions = new Map();
const codes = new Map();
const server = express();
server.disable('x-powered-by');
let origin;
const base = {};
for (const key of [
  'PATH',
  'SystemRoot',
  'ComSpec',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'HOME',
  'LOCALAPPDATA',
  'PROGRAMFILES',
  'PROGRAMFILES(X86)',
  'WINDIR',
  'LANG',
  'PATHEXT',
]) {
  if (process.env[key]) base[key] = process.env[key];
}
function dispose(key) {
  const task = sessions.get(key);
  sessions.delete(key);
  if (!task) return;
  for (const [code, pair] of codes) if (pair.key === key) codes.delete(code);
  if (task.child.connected) task.child.disconnect();
}

function open(key, demo, authHash) {
  const old = sessions.get(key);
  if (old) {
    old.seen = Date.now();
    old.authHash = authHash;
    return old.ready;
  }
  if (sessions.size >= 4) throw Error('Too many editors');
  const data = path.join(dir, key);
  fs.mkdirSync(data, { recursive: true, mode: 0o700 });
  const env = {
    ...base,
    DATA_DIR: data,
    MATCHER_PARENT: origin,
    NODE_ENV: 'production',
    PYTHONUTF8: '1',
    NEXT_TELEMETRY_DISABLED: '1',
    LLM_PROVIDER: 'ollama',
    LLM_MODEL: process.env.MATCHER_MODEL || 'qwen3-vl:2b',
    MATCHER_EXTERNAL: demo && external ? 'yes' : 'no',
  };
  const child = fork(path.join(__dirname, 'workspace.cjs'), [], { cwd: work, env });
  const task = { child, seen: Date.now(), env, authHash };
  sessions.set(key, task);
  task.ready = new Promise((resolve, fail) => {
    const timer = setTimeout(() => {
      if (sessions.get(key) === task) dispose(key);
      fail(Error('Timeout'));
    }, 120000);
    child.once('message', (info) => {
      clearTimeout(timer);
      resolve({ ...info, child, env });
    });
    const exit = () => {
      clearTimeout(timer);
      if (sessions.get(key) === task) dispose(key);
      fail(Error('Engine stopped'));
    };
    child.once('error', exit);
    child.once('exit', exit);
  });
  return task.ready;
}
setInterval(() => {
  for (const [key, t] of sessions) if (Date.now() - t.seen > 7200000) dispose(key);
}, 60000).unref();

async function issue({ child, origin: url }, page) {
  const ticket = random();
  return new Promise((resolve, fail) => {
    function receive(msg) {
      if (msg.ticket !== ticket) return;
      clearTimeout(timer);
      child.off('message', receive);
      resolve({ url, ticket });
    }
    const timer = setTimeout(() => {
      child.off('message', receive);
      fail(Error('Pairing timeout'));
    }, 5000);
    child.on('message', receive);
    child.send({ ticket, page });
  });
}
async function call(info, path, body) {
  const response = await fetch(info.api + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail;
    const error = Error('Engine rejected request');
    if ([400, 404, 409, 422].includes(response.status)) {
      error.safe =
        typeof detail === 'string'
          ? detail.slice(0, 240)
          : 'Check the selected resume and job fields.';
    }
    throw error;
  }
  return response;
}

server.use((req, res, next) => {
  if ('http://' + req.headers.host !== origin) return reject(res, 403, 'Invalid origin.');
  next();
});
server.post('/__matcher/:op', express.json({ limit: '1mb' }), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { op } = req.params;
  try {
    if (op === 'pair' && !req.headers.origin && !req.headers['sec-fetch-site']) {
      const code = req.body?.code;
      const pair = codes.get(code);
      if (!pair || !sessions.has(pair.key)) return reject(res, 403, 'Pairing expired.');
      codes.delete(code);
      return res.json(pair.info);
    }
    if (
      req.headers.origin !== origin ||
      req.headers['x-inceptron'] !== 'matcher' ||
      !req.is('application/json')
    )
      return reject(res, 403, 'Open from your own portal session.');
    const demo = req.headers['x-demo-session'];
    let key;
    let authHash;
    if (demo && /^[a-f0-9]{64}$/.test(demo))
      key = sha('demo-' + (external ? 'cloud' : 'local') + demo);
    else {
      if (!college || !req.headers.authorization)
        return reject(res, 403, 'Student sign-in required.');
      // A token can be used to revoke its own active session even after expiry.
      // Only the authenticated portal may establish or renew that session.
      authHash = sha(req.headers.authorization);
      if (op === 'close') {
        for (const [owner, active] of sessions) {
          if (active.authHash === authHash) dispose(owner);
        }
        return res.json({ closed: true });
      }
      const result = await fetch('http://127.0.0.1:5000/api/career/identity', {
        method: 'POST',
        headers: { authorization: req.headers.authorization },
        redirect: 'error',
      });
      if (!result.ok) return reject(res, 403, 'Student sign-in required.');
      const student = await result.json();
      if (student.role !== 'student' || !uuid.test(student.id))
        return reject(res, 403, 'Student sign-in required.');
      key = sha('college-' + student.id);
    }
    if (op === 'close') {
      dispose(key);
      return res.json({ closed: true });
    }
    const info = await open(key, !!demo, authHash);
    if (op === 'pairing') {
      const code = random();
      codes.set(code, {
        key,
        info: { data: info.env.DATA_DIR, print: info.print, origin: info.origin },
      });
      setTimeout(() => codes.delete(code), 60000).unref();
      return res.json({
        command: process.execPath,
        args: [path.join(__dirname, 'mcp.cjs')],
        env: {
          MATCHER_PAIR: code,
          MATCHER_PORT: String(listener.address().port),
        },
      });
    }
    const { id, master, job, page } = req.body;
    if (op === 'launch') {
      const pages = ['dashboard', 'queue', 'resume-wizard', 'settings', 'tracker', 'tailor'];
      if (!pages.includes(page) && !(page === 'builder' && uuid.test(id)))
        return reject(res, 400, 'Invalid page.');
      return res.json(await issue(info, page === 'builder' ? '/builder?id=' + id : '/' + page));
    }
    if (op === 'import' || op === 'queue') {
      const copied = await (await call(info, '/portal/import', master)).json();
      if (op === 'queue') {
        await call(info, '/api/v1/jobs/queue', {
          resume_id: copied.id,
          job_description: job.description,
          role: job.title,
          company: job.company,
          user_details: ['role', 'company'],
        });
      }
      return res.json(await issue(info, op === 'queue' ? '/queue' : '/builder?id=' + copied.id));
    }
    if (op === 'list') {
      const { data } = await (await call(info, '/api/v1/resumes/list?include_master=true')).json();
      return res.json({
        items: data
          .filter((r) => r.processing_status === 'ready')
          .map((r) => ({
            id: r.resume_id,
            name: r.title || r.filename || 'Resume',
            master: r.is_master,
          })),
      });
    }
    if (op === 'pdf' && uuid.test(id)) {
      const response = await call(info, '/portal/pdf/' + id);
      const pdf = Buffer.from(await response.arrayBuffer());
      if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw Error('Invalid PDF');
      return res.json({ content: pdf.toString('base64') });
    }
    return reject(res, 400, 'Unknown action.');
  } catch (e) {
    console.warn('Matcher action failed:', op, e.name);
    return reject(
      res,
      e.safe ? 400 : 503,
      e.safe || 'Private editor unavailable. Check the desktop service and try again.'
    );
  }
});

// In college mode only, delegate requests to the ordinary authenticated portal.
if (college)
  server.use('/api', (req, res) => {
    const headers = {};
    for (const name of ['accept', 'authorization', 'content-type', 'content-length'])
      if (req.headers[name]) headers[name] = req.headers[name];
    const upstream = request(
      { hostname: '127.0.0.1', port: 5000, path: req.originalUrl, method: req.method, headers },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      }
    );
    upstream.on('error', () => res.status(503).end());
    req.pipe(upstream);
  });
server.use('/api', (_req, res) => reject(res, 404, 'This local preview runs with demo data only.'));
function portal(_req, res) {
  const index = fs
    .readFileSync(path.join(dist, 'index.html'), 'utf8')
    .replace(
      '<head>',
      '<head><meta name="inceptron-matcher" content="' +
        (external ? 'fictional-cloud' : 'private') +
        '">'
    );
  res.set('Cache-Control', 'no-store').type('html').send(index);
}
server.get('/index.html', portal);
server.use(express.static(dist, { index: false }));
server.get('*', portal);
const listener = server.listen(Number(process.env.MATCHER_PORT || 4187), '127.0.0.1', () => {
  origin = 'http://127.0.0.1:' + listener.address().port;
  console.log('INCEPTRON desktop ready at ' + origin + '/login');
});
process.once('exit', () => {
  for (const key of sessions.keys()) dispose(key);
});
module.exports = listener;
