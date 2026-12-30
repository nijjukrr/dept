// Shared between the authenticated API and the isolated fictional demo.
export const defaults = {
  planned: 120,
  maximum: 13,
  early: 8,
  warning: 10,
  credit: ['present', 'od'],
  counted: ['absent', 'medical', 'leave'],
};
export const labels = {
  present: 'Present',
  absent: 'Absent',
  od: 'Approved OD',
  leave: 'Approved leave',
  medical: 'Medical leave',
  pending: 'Unmarked',
};
export const kinds = {
  working: 'Working day',
  holiday: 'College holiday',
  public: 'Public holiday',
  cancelled: 'Cancelled',
  exam: 'Exam day',
  saturday: 'Special working Saturday',
};
export const risks = [
  'On track',
  'Approaching limit',
  'Warning',
  'Extended leave',
  'Maximum leave reached',
  'Limit exceeded',
];
export const quick = [
  'All students',
  'Present today',
  'Absent today',
  ...risks.slice(1),
  'Pending attendance',
];
export const reports = [
  'Daily',
  'Weekly',
  'Monthly',
  'Semester',
  'Class-wise',
  'Individual',
  'Extended leave',
  'Limit exceeded',
  'Department-wide',
];
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
export const plus = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const validDate = (d) =>
  typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && plus(d, 0) === d;
export const pct = (n, d) => (d ? Math.round((n * 10000) / d) / 100 : null);
export function check(ok, message = 'Invalid attendance request', status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export function working(term, calendar, d) {
  if (!term || d < term.starts || d > term.ends) return false;
  return calendar[d]
    ? ['working', 'exam', 'saturday'].includes(calendar[d].kind)
    : ![0, 6].includes(new Date(d).getUTCDay());
}
export function validate(action, b) {
  check(b && typeof b === 'object' && !Array.isArray(b));
  const allowed = {
    term: [
      'year',
      'semester',
      'batch',
      'starts',
      'ends',
      'credit',
      'counted',
      'maximum',
      'early',
      'warning',
      'planned',
    ],
    calendar: ['term', 'date', 'reason', 'kind'],
    day: ['term', 'section', 'date'],
    history: ['term', 'student'],
    summary: [
      'term',
      'date',
      'section',
      'search',
      'advisor',
      'risk',
      'quick',
      'sort',
      'desc',
      'page',
      'minDays',
      'maxDays',
      'minPct',
      'maxPct',
      'from',
      'to',
    ],
    write: ['term', 'date', 'section', 'version', 'entries', 'reason'],
  };
  allowed.report = [...allowed.summary, 'report', 'format', 'student'];
  check(
    Object.keys(b).every((k) => k === 'department' || (allowed[action] || allowed.write).includes(k)),
    'Unexpected attendance field.',
  );
  if (action === 'term') {
    check(
      validDate(b.starts) && validDate(b.ends) && b.starts <= b.ends && b.ends <= plus(b.starts, 366),
      'Check semester dates.',
    );
    check(
      typeof b.year === 'string' &&
        /^20\d{2}-20\d{2}$/.test(b.year) &&
        Number(b.year.slice(0, 4)) + 1 === Number(b.year.slice(-4)),
      'Use consecutive academic years.',
    );
    check(
      [b.planned, b.maximum, b.warning, b.early, b.semester].every(Number.isInteger) &&
        b.semester > 0 &&
        b.semester <= 8 &&
        b.planned <= 1 + (Date.parse(b.ends) - Date.parse(b.starts)) / 86400000 &&
        b.planned >= b.maximum &&
        b.maximum > b.warning + 1 &&
        b.warning > b.early &&
        b.early > 0,
      'Check planned days and thresholds.',
    );
    check(
      [b.credit, b.counted].every(
        (arr) => Array.isArray(arr) && arr.every((x) => Object.hasOwn(labels, x) && x !== 'pending'),
      ) &&
        b.credit.includes('present') &&
        b.counted.includes('absent') &&
        !b.credit.some((x) => b.counted.includes(x)),
      'Check credit rules.',
    );
    check(typeof b.batch === 'string' && b.batch.length <= 40);
    return;
  }
  check(typeof b.term === 'string' && b.term.length <= 48);
  for (const k of ['date', 'from', 'to']) if (b[k]) check(validDate(b[k]), 'Check dates.');
  if (b.from && b.to) check(b.from <= b.to, 'End must follow start.');
  for (const k of ['student', 'section', 'search', 'advisor', 'risk', 'quick', 'sort', 'report', 'format'])
    if (b[k] != null) check(typeof b[k] === 'string' && b[k].length <= 120);
  const has = (k) => b[k] != null && b[k] !== '';
  for (const k of ['minPct', 'maxPct', 'minDays', 'maxDays', 'page']) {
    if (!has(k)) continue;
    const value = Number(b[k]);
    check(
      ['string', 'number'].includes(typeof b[k]) &&
        Number.isFinite(value) &&
        (k.endsWith('Pct') || Number.isInteger(value)) &&
        value >= (k === 'page' ? 1 : 0) &&
        value <= (k === 'page' ? 100000 : k.endsWith('Pct') ? 100 : 367),
      'Check numeric filters.',
    );
  }
  for (const suffix of ['Days', 'Pct'])
    if (has('min' + suffix) && has('max' + suffix))
      check(+b['min' + suffix] <= +b['max' + suffix], 'Minimum must not exceed maximum.');
  if (b.quick) check(quick.includes(b.quick));
  if (b.risk) check(risks.includes(b.risk));
  if (b.desc != null) check(typeof b.desc === 'boolean');
  if (b.sort)
    check(
      [
        'name',
        'roll_no',
        'percent',
        'absent',
        'section',
        'updated',
        'level',
        'present',
        'completed',
      ].includes(b.sort),
    );
  if (b.reason != null) check(typeof b.reason === 'string' && b.reason.length <= 250);
  if (b.kind != null) check(typeof b.kind === 'string');
  if (['summary', 'day', 'history', 'report'].includes(action)) {
    if (action === 'history') check(!!b.student);
    if (action === 'report') {
      check(reports.includes(b.report) && ['csv', 'pdf', 'xlsx'].includes(b.format));
      if (b.report === 'Individual') check(!!b.student, 'Select one student.');
      if (b.report === 'Class-wise') check(!!b.section, 'Select a class.');
    }
    return;
  }
  check(validDate(b.date), 'Choose a date.');
  if (action === 'calendar') {
    check(Object.hasOwn(kinds, b.kind) && (b.reason || '').length <= 160);
    if (b.kind === 'saturday') check(new Date(b.date).getUTCDay() === 6, 'Choose a Saturday.');
    return;
  }
  check(Number.isInteger(b.version) && b.version >= 0 && !!b.section, 'Missing class or version.');
  if (['request', 'correct'].includes(action))
    check(
      typeof b.reason === 'string' && b.reason.trim() && b.reason.length <= 250,
      'Enter a correction reason.',
    );
  if (action === 'request') return;
  check(
    ['submit', 'correct', 'draft'].includes(action) &&
      Array.isArray(b.entries) &&
      b.entries.length &&
      b.entries.length <= 2000,
    'Missing or oversized roster.',
  );
  check(new Set(b.entries.map((e) => e?.id)).size === b.entries.length, 'Duplicate students.');
  for (const e of b.entries)
    check(
      e &&
        typeof e.id === 'string' &&
        e.id.length <= 48 &&
        typeof e.status === 'string' &&
        Object.hasOwn(labels, e.status) &&
        (action === 'draft' || e.status !== 'pending') &&
        (!e.reason || (typeof e.reason === 'string' && e.reason.length <= 250)),
      'Check pending students and reasons.',
    );
}
export function stats(marks, t) {
  let present = 0,
    absent = 0,
    credited = 0,
    od = 0,
    missed = 0;
  for (const [, status] of marks) {
    if (status === 'present') present++;
    if (status === 'absent') missed++;
    if (status === 'od') od++;
    if (t.credit.includes(status)) credited++;
    if (t.counted.includes(status)) absent++;
  }
  const completed = marks.length,
    remaining = Math.max(0, t.planned - completed);
  const level =
    absent > t.maximum
      ? 5
      : absent === t.maximum
        ? 4
        : absent > t.warning
          ? 3
          : absent === t.warning
            ? 2
            : absent >= t.early
              ? 1
              : 0;
  return {
    present,
    od,
    missed,
    absent,
    credited,
    completed,
    remaining,
    level,
    risk: risks[level],
    left: Math.max(0, t.maximum - absent),
    excess: Math.max(0, absent - t.maximum),
    percent: pct(credited, completed),
    projection: pct(credited + remaining, t.planned),
  };
}
export function range(t, b) {
  let from = b.from || t.starts,
    to = b.to || t.ends;
  const d = b.date || today();
  if (b.report === 'Daily') from = to = d;
  if (b.report === 'Weekly') {
    from = plus(d, -((new Date(d).getUTCDay() + 6) % 7));
    to = plus(from, 6);
  }
  if (b.report === 'Monthly') {
    from = d.slice(0, 7) + '-01';
    to = plus(plus(from, 32).slice(0, 7) + '-01', -1);
  }
  from = [from, t.starts, b.from || t.starts].sort().pop();
  to = [to, t.ends, b.to || t.ends].sort()[0];
  check(from <= to, 'Selected period is outside the semester or date filter.');
  return { from, to };
}
export function query(data, b, view) {
  const { term, calendar, sheets, rows } = data;
  const day = today();
  if (view === 'day') {
    const sheet = sheets.find((s) => s.day === b.date && s.section === b.section);
    return {
      sheet,
      eligible: working(term, calendar, b.date) && b.date <= day,
      rows: rows.map(({ marks, ...s }) => ({
        ...s,
        mark: s.od ? 'od' : s.mark || 'pending',
        reconcile: !!(sheet?.submitted && s.od && s.mark !== 'od'),
      })),
      calendar,
    };
  }
  if (view === 'history') {
    check(rows.length === 1, 'Student unavailable', 404);
    const { marks, ...s } = rows[0];
    return { term, calendar, student: s, marks, ...stats(marks, term) };
  }
  const { from, to } = range(term, b);
  const daily = {},
    monthly = {},
    classes = {},
    distribution = Object.fromEntries(risks.map((k) => [k, 0]));
  const totals = {
    students: 0,
    completed: 0,
    credited: 0,
    present: 0,
    absent: 0,
    od: 0,
    todayPresent: 0,
    todayAbsent: 0,
    extended: 0,
    repeated: 0,
  };
  const found = [],
    sections = new Set(),
    advisors = new Set();
  const q = (b.search || '').trim().toLowerCase();
  const add = (obj, key, st) => {
    const x = (obj[key] ??= { n: 0, credited: 0, absent: 0 });
    x.n++;
    if (term.credit.includes(st)) x.credited++;
    if (term.counted.includes(st)) x.absent++;
  };
  for (const r of rows) {
    if (b.student && b.student !== r.id) continue;
    if (r.advisor) advisors.add(r.advisor);
    if (b.advisor && r.advisor !== b.advisor) continue;
    if (b.section && r.section !== b.section) continue;
    sections.add(r.section);
    if (q && ![r.name, r.roll_no, r.reg_no, r.section, r.batch].join(' ').toLowerCase().includes(q)) continue;
    const marks = r.marks.filter(([d]) => d >= from && d <= to);
    const current = r.marks.find(([d]) => d === day)?.[1] || 'pending';
    const all = stats(r.marks, term);
    const period = stats(marks, term);
    const match = (k) =>
      !k ||
      k === quick[0] ||
      (k === quick[1]
        ? current === 'present'
        : k === quick[2]
          ? current === 'absent'
          : k === quick[5]
            ? all.absent > term.warning
            : k === quick[8]
              ? current === 'pending' && working(term, calendar, day)
              : all.risk === k);
    if (
      !match(b.quick) ||
      (b.risk && all.risk !== b.risk) ||
      (b.report === 'Extended leave' && all.absent <= term.warning) ||
      (b.report === 'Limit exceeded' && all.absent <= term.maximum)
    )
      continue;
    const minPct = b.minPct === '' ? null : b.minPct,
      maxPct = b.maxPct === '' ? null : b.maxPct;
    if (
      (minPct != null || maxPct != null) &&
      (period.percent == null || period.percent < +(minPct ?? 0) || period.percent > +(maxPct ?? 100))
    )
      continue;
    if (period.absent < +(b.minDays || 0) || period.absent > +(b.maxDays === '' ? 367 : (b.maxDays ?? 367)))
      continue;
    for (const [d, status] of marks) {
      add(daily, d, status);
      add(monthly, d.slice(0, 7), status);
      add(classes, r.section, status);
    }
    totals.students++;
    distribution[all.risk]++;
    if (current === 'present') totals.todayPresent++;
    if (current === 'absent') totals.todayAbsent++;
    if (all.absent > term.warning) totals.extended++;
    if (period.missed >= 2) totals.repeated++;
    for (const k of ['present', 'absent', 'completed', 'credited', 'od']) totals[k] += period[k];
    const { id, name, section, roll_no, reg_no, advisor, updated } = r;
    found.push({
      id,
      name,
      section,
      roll_no,
      reg_no,
      advisor,
      updated,
      current,
      ...period,
      risk: all.risk,
      left: all.left,
      level: all.level,
      semesterAbsent: all.absent,
      excess: all.excess,
      status: from === to ? marks[0]?.[1] || 'pending' : undefined,
    });
  }
  const sort = [
    'name',
    'roll_no',
    'percent',
    'absent',
    'section',
    'updated',
    'level',
    'present',
    'completed',
  ].includes(b.sort)
    ? b.sort
    : 'roll_no';
  found.sort(
    (a, c) =>
      ((a[sort] ?? -1) < (c[sort] ?? -1) ? -1 : (a[sort] ?? -1) > (c[sort] ?? -1) ? 1 : 0) *
      (b.desc === true ? -1 : 1),
  );
  const size = 25,
    start = (Math.max(1, +b.page || 1) - 1) * size;
  const pending = working(term, calendar, day)
    ? [...sections].filter((sec) => !sheets.some((s) => s.section === sec && s.submitted && s.day === day))
    : [];
  return {
    term,
    from,
    to,
    day,
    calendar,
    pending,
    advisors: [...advisors],
    sheets,
    totals: { ...totals, percent: pct(totals.credited, totals.completed) },
    daily,
    monthly,
    classes,
    distribution,
    pages: Math.ceil(found.length / size),
    rows: view === 'report' ? found : found.slice(start, start + size),
  };
}
