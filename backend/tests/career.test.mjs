import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, compare, analytics } from '../career/match.mjs';
import { parseUpload, career } from '../career/service.mjs';

const job = {
  title: 'Frontend engineer',
  company: 'Example',
  description:
    'Develop JavaScript applications using React, CSS and TypeScript. Bachelor degree preferred.',
  skills: 'Git, GraphQL',
};
const resume = 'Projects\nReact applications in JavaScript and CSS\nEducation\nBachelor degree';
const encoded = (s) => Buffer.from(s).toString('base64');
const file = { filename: 'test.txt', name: 'First', content: encoded(resume), mime: 'text/plain' };
test('private files require simple names, matching types, readable contents and size limits', async () => {
  assert.equal((await parseUpload(file)).extracted, resume);
  for (const change of [
    { filename: '../bad.txt' },
    { filename: 'cv.exe' },
    { filename: 'not.pdf' },
    { content: '!!' },
    { content: encoded('x'.repeat(1048577)) },
    { content: encoded('MZ' + resume) },
    { content: encoded('%PDF-1.1' + resume) },
    { content: encoded('too short') },
    { name: ' ' },
    { content: encoded(resume + '\0') },
    {
      filename: 'a.pdf',
      mime: 'application/pdf',
      content: encoded('%PDF-1.7 /JavaScript ' + resume + '%%EOF'),
    },
  ])
    await assert.rejects(
      parseUpload({ ...file, ...change }, async () => resume),
      { status: 400 },
    );
});
test('exact skill tokens, explicit requirements and weighted explanation', () => {
  const r = analyze(resume, job);
  assert.deepEqual(r.matched, ['JavaScript', 'React', 'CSS']);
  assert.deepEqual(r.missing, ['TypeScript', 'Git', 'GraphQL']);
  assert(r.warnings.some((w) => w.includes('experience')));
  assert.equal(
    r.score,
    Math.round(
      r.factors.reduce((sum, f) => sum + f.percent * f.weight, 0) /
        r.factors.reduce((sum, f) => sum + f.weight, 0),
    ),
  );
  assert.equal(r.factors.find((f) => f.name === 'Education').percent, 100);
  const skills = analyze('C++ JavaScript GitHub go to school.', {
    title: 'C engineer',
    description: 'Use Java, Git, Go and C++ for tools.',
  });
  assert.deepEqual(skills.matched, ['C++']);
});
test('comparison identifies both reductions and gains against one posting', () => {
  const a = analyze(resume, job),
    b = analyze(resume + '\nExperience\nBuilt TypeScript applications with Git and GraphQL', job);
  assert(compare(a, b).delta > 0);
  assert.deepEqual(compare(a, b).gained, compare(b, a).lost);
  assert.equal(compare(a, a).delta, 0);
  assert(compare(b, a).removed.includes('typescript'));
});
test('client cannot supply owner, score, invalid dates or call internal actions', async () => {
  const id = '12345678-1234-1234-1234-123456789abc';
  for (const [op, body] of [
    ['list', { actor_id: id }],
    ['save', { score: 100 }],
    ['text', {}],
    ['status', { app_id: id, status: 'Approved' }],
    ['save', { job: { ...job, deadline: '2027-02-31' }, resume_id: id }],
    ['analyze', { job, resume_id: id, compare_id: id }],
  ]) {
    await assert.rejects(
      career(op, body, false, () => assert.fail('Reached DB')),
      (e) => [400, 404].includes(e.status),
    );
  }
});
test('conversion counts unique applications, excludes unscored jobs from averages and counts zeros', () => {
  const base = {
    job,
    status: 'Offer',
    created_at: '2027-01-01',
    events: ['Saved', 'Applied', 'Interview', 'Offer'].map((status) => ({ status })),
    rounds: 2,
  };
  const s = analytics([
    { ...base, analysis: { score: 0, missing: ['Git'] } },
    { ...base, analysis: { score: 64, missing: ['Git'] } },
    { ...base, status: 'Saved', rounds: 0, events: [] },
  ]);
  assert.deepEqual([s.average, s.submitted, s.active, s.offers, s.interviews], [32, 2, 1, 2, 2]);
  assert.deepEqual(s.gaps, [['Git', 2]]);
  assert.equal(analytics([]).average, null);
});
