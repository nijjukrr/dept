import { roster } from './demo';
import { notify } from './demoNotifications';
import {
  check,
  defaults,
  query,
  stats,
  today,
  plus,
  validate,
  working,
} from '../../../backend/attendance/engine.mjs';

const key = 'inceptron-attendance-demo-v1';
const section = 'CSE-A',
  batch = '2025-2029';
function initial() {
  const start = plus(today(), -45);
  const year = Number(start.slice(0, 4));
  return [
    {
      term: {
        ...defaults,
        id: 'demo-term',
        batch,
        year: year + '-' + (year + 1),
        semester: 4,
        starts: start,
        ends: plus(start, 179),
      },
      sheets: [],
      calendar: {},
    },
  ];
}
export async function demoAttendance(config) {
  const role = { student: 'student', advisor: 'teacher', hod: 'admin' }[
    sessionStorage.getItem('SIET_demo_role')
  ];
  check(role, 'Choose a demo role.');
  const action = config.url.split('/').at(-1);
  const b = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
  const store = JSON.parse(sessionStorage.getItem(key) || 'null') || initial();
  const save = () => sessionStorage.setItem(key, JSON.stringify(store));
  if (action === 'context') {
    save();
    return { role, defaults, section, batch, terms: store.map((x) => x.term), classes: [{ section, batch }] };
  }
  validate(action, b);
  if (action === 'term') {
    check(
      role === 'admin' &&
        b.batch === batch &&
        !store.some(
          (t) => t.term.semester === b.semester || (t.term.starts <= b.ends && t.term.ends >= b.starts),
        ),
      'Check batch, semester number and overlapping dates.',
    );
    const term = { ...b, id: crypto.randomUUID() };
    store.unshift({ term, sheets: [], calendar: {} });
    save();
    return term;
  }
  const data = store.find((x) => x.term.id === b.term);
  check(data && (!b.section || b.section === section));
  const { term, sheets, calendar } = data;
  const sheet = sheets.find((s) => s.day === b.date);
  const ods = JSON.parse(sessionStorage.getItem('inceptron-fictional-od-v1') || '[]').filter(
    (o) => o.status === 'Approved',
  );
  const approved = (s, d) =>
    ods.some(
      (o) =>
        o.starts <= d &&
        o.ends >= d &&
        (o.roll_no === s.roll_no || o.members?.some((m) => m.roll_no === s.roll_no || m.user_id === s.id)),
    );
  const rows = roster
    .filter((s) => s.class === section && s.batch === batch)
    .map((s) => {
      const marks = [];
      for (const h of sheets) {
        const entry = h.entries[s.id];
        if (h.submitted && entry) marks.push([h.day, entry.status, entry.reason]);
      }
      marks.sort(([a], [b]) => a.localeCompare(b));
      const entry = sheet?.entries[s.id];
      return {
        id: s.id,
        name: s.name,
        roll_no: s.roll_no,
        reg_no: s.reg_no || 'REG-' + s.roll_no,
        section,
        batch,
        advisor: 'Demo Advisor',
        marks,
        updated: sheets.find((h) => h.submitted && h.entries[s.id])?.updated,
        mark: entry?.status,
        reason: entry?.reason,
        od: approved(s, b.date),
      };
    });
  if (['summary', 'history', 'day', 'report'].includes(action)) {
    check(role !== 'student' || (action === 'history' && b.student === 'sample-1'));
    check(action !== 'report' || role === 'admin');
    const result = query(
      {
        term,
        calendar,
        sheets:
          role === 'student'
            ? []
            : sheets.map(({ entries, ...h }) => ({
                ...h,
                reconcile:
                  h.submitted &&
                  rows.some((s) => entries[s.id] && entries[s.id].status !== 'od' && approved(s, h.day)),
              })),
        rows: rows.filter((r) => !b.student || r.id === b.student),
      },
      b,
      action,
    );
    if (action !== 'report') return result;
    const { render } = await import('../../../backend/attendance/reports.mjs');
    const { bytes, mime } = await render(result, b);
    return new Blob([bytes], { type: mime });
  }
  check(b.date >= term.starts && b.date <= term.ends, 'Date outside semester.');
  if (action === 'calendar') {
    check(role === 'admin' && !sheet?.submitted, 'Calendar locked on submitted dates.');
    calendar[b.date] = { kind: b.kind, reason: b.reason };
    save();
    return {};
  }
  check(b.date <= today() && working(term, calendar, b.date), 'Choose an eligible day.');
  check(b.version === (sheet?.version || 0), 'Attendance changed. Reload.');
  if (action === 'request') {
    check(role === 'teacher' && sheet?.submitted && !sheet.request);
    sheet.request = b.reason;
    save();
    return {};
  }
  check(
    action === 'correct' ? role === 'admin' && sheet?.submitted : role === 'teacher' && !sheet?.submitted,
    'This day is locked.',
  );
  check(
    action !== 'submit' || sheets.filter((h) => h.submitted).length < term.planned,
    'Planned days exhausted.',
  );
  const entries = Object.fromEntries(b.entries.map((e) => [e.id, e]));
  check(
    rows.length === b.entries.length &&
      rows.every((r) => entries[r.id] && r.od === (entries[r.id].status === 'od')),
    'Refresh the roster and OD approvals.',
  );
  const next = {
    day: b.date,
    section,
    entries,
    version: b.version + 1,
    submitted: action !== 'draft',
    updated: new Date().toISOString(),
    author: 'Demo Advisor',
  };
  if (sheet) sheets.splice(sheets.indexOf(sheet), 1);
  sheets.unshift(next);
  save();
  if (!next.submitted) return { version: next.version };
  for (const lead of rows) {
    const ownInbox = lead.id === 'sample-1';
    const old = lead.marks.find(([d]) => d === b.date)?.[1],
      status = entries[lead.id].status;
    const before = stats(lead.marks, term);
    const after = stats([...lead.marks.filter(([d]) => d !== b.date), [b.date, status]], term);
    const message = [
      b.date,
      section,
      action === 'correct' ? 'Demo HOD' : 'Demo Advisor',
      status,
      after.absent + ' counted absences',
      after.percent + '% attendance',
    ].join(' | ');
    if (ownInbox && status !== old && (status === 'absent' || old))
      notify(
        ['student'],
        status === 'absent' ? 'Marked absent' : 'Attendance corrected',
        message,
        term.id,
        null,
        'attendance',
      );
    if (after.level > before.level) {
      const recipients = ownInbox ? ['student'] : [];
      if (after.level >= 3) recipients.push('advisor');
      if (after.level === 5) recipients.push('hod');
      notify(
        recipients,
        after.risk,
        lead.name + ' | ' + message + ' | ' + after.left + ' of ' + term.maximum + ' days left',
        term.id,
        null,
        'attendance',
      );
    }
  }
  return { version: next.version };
}
