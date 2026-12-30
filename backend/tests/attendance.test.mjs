import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, stats, working, validate, query, range, reports, plus } from '../attendance/engine.mjs';
import { render } from '../attendance/reports.mjs';
const term = {
  ...defaults,
  id: 'test',
  year: '2025-2026',
  semester: 1,
  batch: '2025-2029',
  starts: '2025-07-01',
  ends: '2025-12-31',
};
const marks = (n) =>
  Array.from({ length: 50 }, (_, i) => [plus(term.starts, i), i < n ? 'absent' : 'present']);
const data = {
  term,
  sheets: [],
  calendar: {},
  rows: [8, 10, 11, 13, 14].map((n, i) => ({
    name: i ? 'Person ' + i : '=SUM(1,2)',
    section: 'CSE-A',
    reg_no: 'TEST0' + i,
    roll_no: 'DEMO' + i,
    id: String(i),
    marks: marks(n),
    advisor: 'Advisor',
  })),
};
test('eligible days only, projection, exhaustion and excess', () => {
  assert.equal(stats([], term).percent, null);
  assert.equal(stats(marks(10), term).percent, 80);
  for (const [n, pct] of [
    [10, 91.67],
    [13, 89.17],
    [14, 88.33],
  ]) {
    const out = stats(marks(n), term);
    assert.equal(out.projection, pct);
    assert.equal(out.left, Math.max(13 - n, 0));
    assert.equal(out.excess, Math.max(n - 13, 0));
  }
});
test('default and custom leave policy', () => {
  const rows = ['od', 'leave', 'medical', 'present'].map((s) => ['day', s]);
  const normal = stats(rows, term);
  assert.equal(normal.percent, 50);
  assert.equal(normal.absent, 2);
  const changed = stats(rows, { ...term, credit: ['present', 'od', 'medical'], counted: ['absent'] });
  assert.equal(changed.percent, 75);
  assert.equal(changed.absent, 0);
});
test('threshold boundaries and quick filters use semester totals', () => {
  assert.deepEqual(
    [7, 8, 9, 10, 11, 12, 13, 14].map((n) => stats(marks(n), term).level),
    [0, 1, 1, 2, 3, 3, 4, 5],
  );
  const out = query(data, { quick: 'Extended leave', to: term.starts }, 'summary');
  assert.equal(out.totals.students, 3);
  assert.equal(out.totals.completed, 3);
  assert.equal(query(data, { quick: 'Limit exceeded' }, 'summary').rows[0].id, '4');
  assert.equal(
    query(data, { advisor: 'Advisor', minPct: 80, maxDays: 8, search: 'test00' }, 'summary').rows.length,
    1,
  );
});
test('weekends and calendar overrides', () => {
  const sat = '2025-07-05';
  assert(!working(term, {}, sat));
  assert(working(term, { [sat]: { kind: 'saturday' } }, sat));
  for (const kind of ['public', 'holiday', 'cancelled'])
    assert(!working(term, { [term.starts]: { kind } }, term.starts));
  assert(working(term, { [sat]: { kind: 'exam' } }, sat));
});
test('reject incomplete submissions and impossible policies', () => {
  const { id, ...policy } = term;
  validate('term', policy);
  for (const patch of [
    { planned: 0 },
    { early: 11 },
    { maximum: 10 },
    { semester: 9 },
    { ends: '2025-11-31' },
    { credit: ['absent'] },
  ]) {
    assert.throws(() => validate('term', { ...policy, ...patch }));
  }
  const draft = {
    term: term.id,
    date: term.starts,
    section: 'CSE-A',
    version: 0,
    entries: [{ id: 'a', status: 'pending' }],
  };
  validate('draft', draft);
  assert.throws(() => validate('submit', draft));
  assert.throws(() => validate('draft', { ...draft, entries: [...draft.entries, ...draft.entries] }));
});
test('daily, weekly and monthly exports intersect the chosen date range', () => {
  const date = '2025-07-02';
  for (const [report, to] of [
    ['Daily', date],
    ['Weekly', '2025-07-06'],
    ['Monthly', '2025-07-31'],
  ]) {
    assert.deepEqual(range(term, { report, date, from: date }), { from: date, to });
  }
  assert.throws(() => range(term, { report: 'Daily', date, to: term.starts }));
});
test('all report types validate and CSV neutralizes spreadsheet formulas', async () => {
  for (const report of reports) {
    const opts = {
      term: term.id,
      report,
      date: term.starts,
      format: 'csv',
      section: 'CSE-A',
      student: report === 'Individual' ? '0' : undefined,
    };
    validate('report', opts);
    const out = query(data, opts, 'report');
    if (report === 'Individual') assert.equal(out.rows.length, 1);
    const { bytes } = await render(out, opts);
    const csv = new TextDecoder().decode(bytes);
    assert(csv.includes(report + ' attendance report'));
    assert(!csv.includes('"=SUM('));
    if (report === 'Daily') assert(csv.includes("'=SUM(1,2)"));
  }
});
