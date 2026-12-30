import { useState } from 'react';
import { Select } from './common';
import { api, kinds, labels, plus, today } from './data';
import client from '../api/client';
export default function Policy({ ctx, term, refresh }) {
  const d = today(),
    y = Number(d.slice(0, 4));
  const [form, set] = useState({
    ...ctx.defaults,
    batch: term?.batch || ctx.classes[0]?.batch,
    semester: 1,
    starts: d,
    ends: plus(d, 179),
    year: y + '-' + (y + 1),
  });
  const [day, change] = useState({ date: d, kind: 'holiday', reason: '' });
  const [error, fail] = useState(''),
    [busy, lock] = useState(false);
  const field = (k, v) => set({ ...form, [k]: v });
  async function save(e, action, body) {
    e.preventDefault();
    lock(true);
    fail('');
    try {
      const result = await api(action, body);
      refresh(action === 'term' ? 'Semester created' : 'Calendar updated', result.id);
    } catch (err) {
      fail(err.message);
    } finally {
      lock(false);
    }
  }
  async function timeline() {
    try {
      const plans = (await client.get('/timeline')).data;
      const events = plans.find((p) => p.scope === 'Department')?.events || plans[0]?.events || [];
      const start = events.find((e) => /classes begin|opening|commencement/i.test(e.title));
      const last = events.find((e) => /last working day|classes end/i.test(e.title));
      if (!start && !last) throw Error('No start or end found in published plans. Enter dates manually.');
      set({ ...form, starts: start?.start || form.starts, ends: last?.end || last?.start || form.ends });
      fail('');
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <section className="card">
      {error && (
        <p className="att-warning" role="alert">
          {error}
        </p>
      )}
      {term && (
        <>
          <h3>Working-day exceptions</h3>
          <p>
            Monday to Friday are working days by default. Exam days and special Saturdays count. Submitted
            days are locked.
          </p>
          <form className="att-line" onSubmit={(e) => save(e, 'calendar', { ...day, term: term.id })}>
            <label>
              Calendar date
              <input
                required
                type="date"
                min={term.starts}
                max={term.ends}
                value={day.date}
                onChange={(e) => change({ ...day, date: e.target.value })}
              />
            </label>
            <Select
              label="Day type"
              options={Object.entries(kinds)}
              value={day.kind}
              onChange={(kind) => change({ ...day, kind })}
            />
            <label>
              Note
              <input
                maxLength={160}
                value={day.reason}
                onChange={(e) => change({ ...day, reason: e.target.value })}
              />
            </label>
            <button className="btn btn-secondary" disabled={busy}>
              Update calendar
            </button>
          </form>
        </>
      )}
      <details open={!term}>
        <summary>Create a semester and set policy</summary>
        <p>
          Check dates before creating the term. The policy is fixed for this semester. Calendar exceptions can
          be updated separately.
        </p>
        <button className="btn btn-ghost" onClick={timeline}>
          Use published semester dates
        </button>
        <form onSubmit={(e) => save(e, 'term', form)}>
          <div className="att-fields">
            <Select
              label="Batch"
              options={[...new Set(ctx.classes.map((c) => c.batch))]}
              value={form.batch}
              onChange={(v) => field('batch', v)}
            />
            {Object.entries({
              year: 'Academic year',
              semester: 'Semester',
              starts: 'First day',
              ends: 'Last day',
              planned: 'Planned days',
              maximum: 'Maximum absence',
              early: 'Early reminder',
              warning: 'Warning threshold',
            }).map(([k, name]) => (
              <label key={k}>
                {name}
                <input
                  type={k === 'year' ? 'text' : k === 'starts' || k === 'ends' ? 'date' : 'number'}
                  required
                  value={form[k]}
                  onChange={(e) =>
                    field(k, e.target.type === 'number' ? Number(e.target.value) : e.target.value)
                  }
                />
              </label>
            ))}
            {['od', 'leave', 'medical'].map((k) => (
              <Select
                key={k}
                label={labels[k]}
                value={form.credit.includes(k) ? 'credit' : form.counted.includes(k) ? 'counted' : 'neither'}
                options={[
                  ['credit', 'Credit attendance'],
                  ['counted', 'Count absence'],
                  ['neither', 'No credit or penalty'],
                ]}
                onChange={(v) => {
                  const next = { ...form };
                  for (const rule of ['credit', 'counted'])
                    next[rule] = [...form[rule].filter((x) => x !== k), ...(v === rule ? [k] : [])];
                  set(next);
                }}
              />
            ))}
          </div>
          <p>
            Extended leave starts above {form.warning} days. Violation starts above {form.maximum} days.
          </p>
          <button className="btn btn-primary" disabled={busy}>
            Create semester
          </button>
        </form>
      </details>
    </section>
  );
}
