import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { analyze, compare, frequencies, mean } from '../career/match.mjs';

// Board IDs, not copied postings. Full normalized JDs stay in the ignored test cache.
const boards = {
  canonical: [6448444, 4124053, 5172247, 4439935, 2969042, 8456286, 5370815, 4857458],
  figma: [6233043004, 6265726004, 6207801004, 6200626004, 6180005004, 5691911004, 6143238004],
  stripe: [6176758, 8318745],
  grafanalabs: [6209461004, 6226998004],
  elastic: [8446448],
};
const versions = {
  Systems:
    'Skills\nLinux Ubuntu C++ Go Python Git Docker Kubernetes Networking Distributed systems\nExperience\nLinux networking and cloud support using Go and Python. Built distributed systems with Docker.\nProjects\nUbuntu containers with Kubernetes and C++ services on Linux.\nEducation\nBachelor degree in Computer Science',
  Web: 'Skills\nReact TypeScript JavaScript HTML CSS Figma Design systems Python SQL PostgreSQL Accessibility Analytics\nExperience\nBuilt responsive web applications in React with TypeScript and JavaScript and worked on product design with Figma.\nProjects\nDesign systems with React components and a Python data analytics dashboard with SQL.\nEducation\nBachelor degree in Computer Science',
};
function plain(html) {
  return html
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp;)?(?:nbsp|amp|quot|#\d+|\w+);/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const folder = new URL('../node_modules/.career-evaluation/', import.meta.url);
await fs.mkdir(folder, { recursive: true });
const rows = [];
for (const [board, ids] of Object.entries(boards)) {
  const file = new URL(board + '.json', folder);
  if (process.argv.includes('--fetch')) {
    const response = await fetch(
      'https://boards-api.greenhouse.io/v1/boards/' + board + '/jobs?content=true',
    );
    if (!response.ok) throw Error(board + ' returned ' + response.status);
    const { jobs } = await response.json();
    await fs.writeFile(file, JSON.stringify(jobs.filter((j) => ids.includes(j.id))));
  }
  const jobs = JSON.parse(await fs.readFile(file, 'utf8'));
  for (const id of ids) {
    const job = jobs.find((j) => j.id === id);
    assert(job?.content, 'Posting unavailable: ' + board + ' ' + id + '. Use the original snapshot.');
    const description = plain(job.content);
    assert(description.length > 300);
    const title = job.title.trim(),
      company = {
        canonical: 'Canonical',
        figma: 'Figma',
        stripe: 'Stripe',
        grafanalabs: 'Grafana Labs',
        elastic: 'Elastic',
      }[board];
    const result = Object.fromEntries(
      Object.entries(versions).map(([key, text]) => [
        key,
        analyze(text, { company, description, title }),
      ]),
    );
    const change = compare(result.Systems, result.Web);
    rows.push({
      company,
      title,
      description,
      url: job.absolute_url,
      hash: createHash('sha256').update(description).digest('hex'),
      result,
      change,
    });
  }
}
assert.equal(rows.length, 20);
assert.equal(new Set(rows.map((r) => r.hash)).size, 20);
const summary = Object.keys(versions).map((version) => {
  const results = rows.map((r) => r.result[version]),
    scores = results.map((r) => r.score);
  return {
    version,
    mean: mean(scores),
    highest: Math.max(...scores),
    lowest: Math.min(...scores),
    gaps: frequencies(results.flatMap((r) => r.missing)).slice(0, 5),
    hits: frequencies(results.flatMap((r) => r.matched)).slice(0, 5),
  };
});
const winner =
  summary[0].mean === summary[1].mean ? 'Tie' : summary[0].mean > summary[1].mean ? 'Systems' : 'Web';
const count = (f) => rows.filter((r) => f(r.change.delta)).length;
const movement = {
  improved: count((d) => d > 0),
  reduced: count((d) => d < 0),
  unchanged: count((d) => !d),
};
console.log(JSON.stringify({ summary, winner, movement }));
await fs.writeFile(
  new URL('results.json', folder),
  JSON.stringify({ summary, winner, movement, versions, rows }, null, 2),
);
const report = [
  '# Career tracker evaluation',
  '',
  '20 distinct public Greenhouse job descriptions, evaluated in full against two fictional resumes. Scores measure text overlap, not hiring outcomes. Company boilerplate can affect keywords. The change from Systems to Web deliberately trades infrastructure experience for design and web evidence.',
  '',
  '| Resume | Mean | High | Low | Frequent matches | Frequent gaps |',
  '|---|---:|---:|---:|---|---|',
  ...summary.map(
    (s) =>
      '| ' +
      [
        s.version,
        s.mean,
        s.highest,
        s.lowest,
        ...[s.hits, s.gaps].map((v) => v.map(([k, n]) => k + ' (' + n + ')').join(', ')),
      ].join(' | ') +
      ' |',
  ),
  '',
  'Best mean score — ' +
    winner +
    '. Switching to Web improved ' +
    movement.improved +
    ', reduced ' +
    movement.reduced +
    ' and left ' +
    movement.unchanged +
    ' unchanged.',
  '',
  '| Posting | Systems | Web | Change (points) | Evaluation notes |',
  '|---|---:|---:|---:|---|',
];
const list = (v) => v.join(', ') || 'none';
for (const { company, title, url, result, change: c } of rows) {
  report.push(
    '| [' +
      company +
      ' · ' +
      title.replaceAll('|', '/ ') +
      '](' +
      url +
      ') | ' +
      c.previous +
      ' | ' +
      c.next +
      ' | ' +
      (c.delta > 0 ? '+' : '') +
      c.delta +
      ' | Gained ' +
      list(c.gained) +
      ' · Lost ' +
      list(c.lost) +
      ' |',
  );
}
report.push(
  '',
  '## Evidence by job',
  '',
  'Full text and factor breakdowns are saved locally in the ignored evaluation cache. The digest identifies the normalized posting used for each score.',
);
for (const { company, title, result, hash } of rows) {
  report.push('', '### ' + company + ' · ' + title, '', 'SHA-256 `' + hash + '`', '');
  for (const [key, r] of Object.entries(result)) {
    report.push(
      '- **' +
        key +
        '** matched ' +
        list(r.matched) +
        '. Missing skills — ' +
        list(r.missing) +
        '. Matched keywords — ' +
        list(r.keywords) +
        '. Missing keywords — ' +
        list(r.missingKeywords) +
        '.',
    );
  }
}
await fs.writeFile(new URL('../../docs/career-evaluation.md', import.meta.url), report.join('\n') + '\n');
