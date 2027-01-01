const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');

function plain(value, max) {
  if (typeof value !== 'string') return '';
  const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return value
    .replace(/<\s*(?:br|\/p|\/li|\/div)\b[^>]{0,300}>/gi, '\n')
    .replace(/<[^>]{1,500}>/g, '')
    .replace(
      /&(amp|quot|apos|lt|gt|nbsp|#\d{1,6});/g,
      (_, name) => entities[name] ?? String.fromCodePoint(Number(name.slice(1))),
    )
    .replace(/\n\s*\n/g, '\n')
    .trim()
    .slice(0, max);
}

function posting(html) {
  for (const [, body] of html.matchAll(
    /<script\b[^>]{0,512}type=["']application\/ld\+json["'][^>]{0,512}>([\s\S]*?)<\/script>/gi,
  )) {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      continue;
    }
    const job = [data]
      .flat()
      .flatMap((entry) => entry?.['@graph'] || entry)
      .find((item) => item?.['@type'] === 'JobPosting');
    if (!job?.description) continue;
    const address = [job.jobLocation].flat()[0]?.address;
    return {
      title: plain(job.title, 120),
      company: plain(job.hiringOrganization?.name, 100),
      description: plain(job.description, 20000),
      deadline: plain(job.validThrough, 10),
      employment: plain([job.employmentType].flat()[0], 60).replaceAll('_', ' '),
      location: [address?.addressLocality, address?.addressRegion]
        .map((v) => plain(v, 60))
        .filter(Boolean)
        .join(', ')
        .slice(0, 120),
    };
  }
  return null;
}

async function lookup(id, request = fetch, board) {
  // Construct both URLs from validated identifiers. No arbitrary hosts or redirects.
  if (typeof id !== 'string' || !/^\d{5,16}$/.test(id)) throw new Error('Invalid job ID');
  if (board !== undefined && (typeof board !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(board)))
    throw new Error('Invalid board');
  const endpoint = board
    ? 'https://boards-api.greenhouse.io/v1/boards/' + board + '/jobs/' + id
    : 'https://www.linkedin.com/jobs/view/' + id + '/';
  const accept = board ? 'application/json' : 'text/html';
  const response = await request(endpoint, {
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
    credentials: 'omit',
    headers: { Accept: accept },
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith(accept)) return null;
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 1500000) return null;
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString('utf8');
  if (!board) return posting(body);
  const job = JSON.parse(body);
  if (String(job.id) !== id || typeof job.content !== 'string') return null;
  return {
    company: plain(job.company_name, 100),
    title: plain(job.title, 120),
    location: plain(job.location?.name, 120),
    description: plain(job.content.replaceAll('&lt;', '<').replaceAll('&gt;', '>'), 20000),
  };
}

const router = Router();
router.post(
  '/',
  rateLimit({ windowMs: 60000, limit: 10, standardHeaders: true, legacyHeaders: false }),
  async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const id = req.body?.id;
    if (typeof id !== 'string' || !/^\d{5,16}$/.test(id)) return res.sendStatus(400);
    try {
      const job = await lookup(id, fetch, req.body.board);
      if (job) return res.json(job);
    } catch {
      /* Login walls, timeouts and redirects require a manual import. */
    }
    return res.sendStatus(404);
  },
);
module.exports = { router, lookup };
