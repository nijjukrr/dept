import { useState } from 'react';
import { Wait, Metrics, Trend } from './common';
import { useLoad, working, labels, rate, today, dateText, plus, kinds } from './data';
export default function History({ term, student, revision }) {
  const { data, error } = useLoad('history', { term: term.id, student }, revision);
  return data ? <Record key={student + term.id} data={data} /> : <Wait error={error} />;
}
function Record({ data: d }) {
  const { term: t, calendar, marks, student } = d;
  const start = [today(), t.starts, t.ends].sort()[1];
  const [day, pick] = useState(start);
  const first = day.slice(0, 7) + '-01',
    next = plus(first, 32).slice(0, 7) + '-01';
  const marked = new Map(marks.map(([key, status, reason]) => [key, { status, reason }]));
  const month = [],
    trend = {};
  for (let i = 0; i < new Date(first).getUTCDay(); i++) month.push(null);
  for (let key = first; key < next; key = plus(key, 1)) month.push(key);
  for (const [key, status] of marks) {
    const item = (trend[key.slice(0, 7)] ??= { n: 0, credited: 0, absent: 0 });
    item.n++;
    if (t.credit.includes(status)) item.credited++;
    if (t.counted.includes(status)) item.absent++;
  }
  const state = (key) => marked.get(key)?.status || (working(t, calendar, key) ? 'pending' : 'off');
  const names = { ...labels, off: 'Non-working' };
  return (
    <>
      <div className="att-line">
        <h2>
          {student.name} · {student.roll_no}
        </h2>
        <b>
          {student.section} · {student.advisor || 'No advisor assigned'}
        </b>
      </div>
      {d.level >= 1 && (
        <p className="att-warning" role="alert">
          {d.risk} · {d.absent} of {t.maximum} absences used. {d.left} remaining.{' '}
          {d.excess > 0 && d.excess + ' days over the limit.'}
        </p>
      )}
      <div className="att-duo">
        <section className="card">
          <div className="att-line">
            <h3>Current attendance</h3>
            <span className="att-tag">{d.completed ? d.risk : 'Awaiting submissions'}</span>
          </div>
          <div className="att-ring" style={{ '--rate': (d.percent || 0) + '%' }}>
            <strong>{rate(d.percent)}</strong>
          </div>
          <p>
            {d.completed
              ? d.credited + ' credited days out of ' + d.completed + ' completed working days.'
              : 'No attendance has been submitted.'}
          </p>
          <h3>Projected final attendance · {rate(d.projection)}</h3>
          <p>Assumes credit for all {d.remaining} remaining days.</p>
          <Metrics
            values={{
              Planned: t.planned,
              Present: d.present,
              Absent: d.missed,
              'Approved OD': d.od,
              'Counted absences': d.absent,
              Limit: t.maximum,
              'Allowance left': d.left,
              Excess: d.excess,
            }}
          />
        </section>
        <section className="card">
          <div className="att-line">
            <button
              className="btn btn-secondary"
              aria-label="Previous month"
              disabled={first <= t.starts}
              onClick={() => pick(plus(first, -1))}
            >
              ‹
            </button>
            <h3>
              {new Date(day).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
            </h3>
            <button
              className="btn btn-secondary"
              aria-label="Next month"
              disabled={next > t.ends}
              onClick={() => pick(next)}
            >
              ›
            </button>
          </div>
          <div className="att-calendar">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
              <b key={w}>{w}</b>
            ))}
            {month.map((k, i) =>
              !k ? (
                <span key={i} />
              ) : (
                <button
                  type="button"
                  key={k}
                  aria-label={k + ' ' + names[state(k)]}
                  className={state(k)}
                  aria-pressed={day === k}
                  onClick={() => pick(k)}
                  disabled={k < t.starts || k > t.ends}
                >
                  {Number(k.slice(-2))}
                </button>
              ),
            )}
          </div>
          <div className="att-pills">
            {Object.entries(names).map(([k, v]) => (
              <span key={k} className={'att-tag ' + k}>
                {v}
              </span>
            ))}
          </div>
          <p aria-live="polite">
            {dateText(day)} · {names[state(day)]}{' '}
            {calendar[day] && ' · ' + kinds[calendar[day].kind] + ' ' + (calendar[day].reason || '')}{' '}
            {marked.get(day)?.reason}
          </p>
        </section>
      </div>
      <Trend title="Monthly attendance" data={trend} />
      <section className="card">
        <h3>Attendance history</h3>
        {!marks.length && <p>No final marks yet.</p>}
        {[...marks].reverse().map(([key, s, reason]) => (
          <div key={key} className="att-row">
            <time>{dateText(key)}</time>
            <span className={'att-tag ' + s}>{labels[s]}</span>
            {reason}
          </div>
        ))}
      </section>
    </>
  );
}
