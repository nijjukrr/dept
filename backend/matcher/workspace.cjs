/* One private Next + FastAPI pair per student. No public standalone server. */
const { createServer, request } = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createInterface } = require('node:readline');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { createRequire } = require('node:module');

const work = path.resolve(__dirname, '../../scratch/matcher');
const ui = path.join(work, 'apps/frontend');
const secret = () => randomBytes(32).toString('hex');
const service = secret();
const print = secret();
const cookie = 'rm_' + secret().slice(0, 24);
const tickets = new Map();
let api, engine, handler, origin;
const parent = process.env.MATCHER_PARENT;
const session = secret();
const server = createServer(async (req, res) => {
  const deny = () =>
    res.writeHead(403, { 'Cache-Control': 'no-store' }).end('Open Resume Matcher from INCEPTRON.');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', 'frame-ancestors ' + parent);
  res.setHeader('Cache-Control', 'private, no-store');
  if ('http://' + req.headers.host !== origin || !handler) return deny();
  try {
    if (req.url === '/enter' && req.method === 'POST' && req.headers.origin === parent) {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 250) return deny();
      }
      const ticket = new URLSearchParams(body).get('ticket');
      const entry = tickets.get(ticket);
      tickets.delete(ticket);
      if (!entry || entry.until < Date.now()) return deny();
      res
        .writeHead(303, {
          'Set-Cookie': [
            cookie + '=' + session + '; Path=/; SameSite=Strict; HttpOnly; Max-Age=7200',
            ...(process.env.MATCHER_EXTERNAL === 'yes'
              ? [
                  cookie +
                    '_callback=' +
                    session +
                    '; Path=/auth/callback; SameSite=Lax; HttpOnly; Max-Age=7200',
                ]
              : []),
          ],
          Location: entry.page,
        })
        .end();
      return;
    }
    const printer = req.headers['x-inceptron-print'] === print;
    const cookies = (req.headers.cookie || '').split(/;\s*/);
    const signed =
      cookies.includes(cookie + '=' + session) ||
      (req.url.startsWith('/auth/callback?') && cookies.includes(cookie + '_callback=' + session));
    if (!signed && !printer) return deny();
    if (req.headers.origin && req.headers.origin !== origin && req.headers.origin !== 'null')
      return deny();
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin !== origin) return deny();
    if (!req.url.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\'))
      return deny();
    delete req.headers['x-inceptron-print'];
    delete req.headers.cookie;
    // Only the pinned API prefix is proxied. Neither incoming headers nor the request
    // URL can change the owner, internal service key, or upstream host.
    if (req.url.startsWith('/api/v1/') || req.url.startsWith('/auth/callback?')) {
      if (
        !printer &&
        req.headers['sec-fetch-site'] &&
        req.headers['sec-fetch-site'] !== 'same-origin' &&
        !req.url.startsWith('/auth/callback?')
      )
        return deny();
      const headers = {};
      if (req.headers.origin === origin) headers.origin = origin;
      for (const key of ['accept', 'content-type', 'content-length', 'last-event-id']) {
        if (req.headers[key]) headers[key] = req.headers[key];
      }
      const upstream = request(
        {
          hostname: '127.0.0.1',
          port: api,
          method: req.method,
          path: '/' + service + req.url,
          headers,
        },
        (r) => {
          const safe = { 'cache-control': 'private, no-store' };
          for (const h of ['content-type', 'content-disposition', 'content-length']) {
            if (r.headers[h]) safe[h] = r.headers[h];
          }
          if (
            req.url.startsWith('/auth/callback?') &&
            r.statusCode === 303 &&
            r.headers.location?.startsWith(origin + '/settings?chatgpt=')
          ) {
            safe.location = r.headers.location;
          }
          res.writeHead(r.statusCode, safe);
          r.pipe(res);
        }
      );
      upstream.on('error', () => res.destroy());
      res.on('close', () => upstream.destroy());
      req.pipe(upstream);
      return;
    }
    if (
      !['GET', 'HEAD'].includes(req.method) ||
      /^\/(?:_next\/image|docs|redoc|openapi|api\/|auth\/)/.test(req.url)
    )
      return deny();
    for (const key of Object.keys(req.headers)) {
      if (key.startsWith('x-forwarded-') || key.startsWith('x-middleware-'))
        delete req.headers[key];
    }
    await handler(req, res);
  } catch {
    if (!res.headersSent) res.writeHead(502);
    res.end();
  }
});

async function start() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  const python = path.join(
    work,
    process.platform === 'win32' ? 'venv/Scripts/python.exe' : 'venv/bin/python'
  );
  engine = spawn(python, ['-B', path.join(__dirname, 'engine.py')], {
    cwd: path.join(work, 'apps/backend'),
    env: {
      ...process.env,
      MATCHER_SERVICE: service,
      MATCHER_PRINT: print,
      FRONTEND_BASE_URL: origin,
    },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  engine.on('exit', () => process.exit(1));
  const lines = createInterface({ input: engine.stdout });
  for await (const line of lines) {
    if (/^PORT \d+$/.test(line)) {
      api = Number(line.slice(5));
      break;
    }
  }
  if (!api) throw new Error('Private engine did not start.');
  engine.stdout.resume();
  process.env.BACKEND_ORIGIN = 'http://127.0.0.1:' + api + '/' + service;
  const next = createRequire(path.join(ui, 'package.json'))('next');
  const app = next({ dir: ui, dev: false, hostname: '127.0.0.1', port: server.address().port });
  await app.prepare();
  handler = app.getRequestHandler();
  process.on('message', ({ ticket, page }) => {
    if (ticket) {
      tickets.set(ticket, { page, until: Date.now() + 30000 });
      setTimeout(() => tickets.delete(ticket), 30000).unref();
      process.send({ ticket });
    }
  });
  process.send({ origin, api: process.env.BACKEND_ORIGIN, print });
}
process.once('disconnect', () => {
  engine?.stdin.end();
  server.close();
  setTimeout(() => process.exit(0), 2000).unref();
});
start().catch((err) => {
  console.error('Editor startup failed:', err.name, err.code || '');
  process.exit(1);
});
