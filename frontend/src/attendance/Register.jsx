import { useState, useMemo, useEffect } from 'react';
import { Wait, Metrics } from './common';
import { useLoad, api, dateText, labels } from './data';
import StudentPhoto from '../components/StudentPhoto';
export default function Register(props) {
  const { term, section, date, revision } = props;
  const { data, error } = useLoad('day', { term: term.id, date, section }, revision);
  return data ? <Sheet key={date + section + revision} {...props} {...data} /> : <Wait error={error} />;
}
function Sheet({ term, section, date, rows, sheet, eligible, calendar, head, refresh }) {
  const [entries, set] = useState(() =>
    rows.map((r) => ({ id: r.id, status: r.mark, reason: r.reconcile ? '' : r.reason || '' })),
  );
  const [undo, remember] = useState([]);
  const [selection, select] = useState([]);
  const [search, find] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(search.trim().toLowerCase()), 140);
    return () => clearTimeout(timer);
  }, [search]);
  const [why, reason] = useState('');
  const [busy, lock] = useState(false),
    [error, fail] = useState('');
  const [confirm, ask] = useState(false);
  const final = sheet?.submitted;
  const editable = eligible && (head ? final : !final);
  const visible = useMemo(
    () =>
      rows
        .map((s, i) => ({ ...s, i }))
        .filter((s) =>
          [s.name, s.roll_no, s.reg_no, s.section, s.section.split('-').at(-1), s.batch]
            .join(' ')
            .toLowerCase()
            .includes(searchTerm),
        ),
    [rows, searchTerm],
  );
  function update(ids, status, text) {
    const chosen = new Set(ids);
    remember((old) => [...old.slice(-29), entries]);
    set(
      entries.map((e) =>
        chosen.has(e.id) && e.status !== 'od'
          ? {
              ...e,
              status: status || e.status,
              reason: text ?? (status === 'present' || status === 'pending' ? '' : e.reason),
            }
          : e,
      ),
    );
    select([]);
    ask(false);
  }
  const count = (status) => entries.filter((e) => e.status === status).length;
  const summary = {
    Present: count('present'),
    Absent: count('absent'),
    OD: count('od'),
  };
  const counts = {
    'Total students': entries.length,
    ...summary,
    [labels.medical]: count('medical'),
    [labels.leave]: count('leave'),
    Pending: count('pending'),
  };
  async function save(action) {
    lock(true);
    fail('');
    try {
      await api(action, {
        term: term.id,
        section,
        date,
        version: sheet?.version || 0,
        reason: why,
        entries: action === 'request' ? undefined : entries,
      });
      refresh(
        {
          draft: 'Draft saved. No notifications sent.',
          submit: 'Attendance submitted.',
          correct: 'Correction recorded.',
          request: 'Correction requested.',
        }[action],
      );
    } catch (e) {
      fail(e.message);
      lock(false);
      ask(false);
    }
  }
  return (
    <>
      <div className="att-line">
        <h2>
          {section} · {dateText(date)}
        </h2>
        <b className="att-tag">
          {final ? 'Submitted' : sheet ? 'Draft' : 'Not submitted'} {sheet?.author && ' · ' + sheet.author}
        </b>
      </div>
      {!eligible && (
        <p className="att-warning">
          {calendar[date]?.reason || 'Attendance is unavailable for future dates and non-working days.'}
        </p>
      )}
      {sheet?.request && <p className="att-warning">Correction requested · {sheet.request}</p>}
      {rows.some((r) => r.reconcile) && (
        <p className="att-warning">
          New OD approval found. A correction is needed to credit the highlighted students. Totals below
          preview the change.
        </p>
      )}
      <Metrics values={summary} />
      <div className="register-progress">
        <span>{entries.length-counts.Pending} of {entries.length} marked</span>
        <progress aria-label="Attendance marked" value={entries.length-counts.Pending} max={entries.length||1}/>
      </div>
      <section className="card">
        <div className="att-line">
          <label style={{ flex: '1 1 280px' }}>
            Find a student
            <input
              type="search"
              placeholder="Name, register number, roll or section"
              value={search}
              onChange={(e) => find(e.target.value)}
              list="att-names"
            />
          </label>
          <datalist id="att-names">
            {visible.slice(0, 10).map((s) => (
              <option key={s.id} value={s.roll_no}>
                {s.name} {s.reg_no}
              </option>
            ))}
          </datalist>
          {editable && (
            <>
              <button
                className="btn btn-secondary"
                disabled={!selection.length || busy}
                onClick={() => update(selection, 'absent')}
              >
                Mark as Absent ({selection.length})
              </button>
              <button
                className="btn btn-secondary"
                disabled={!counts.Pending || busy}
                onClick={() =>
                  update(
                    entries.filter((e) => e.status === 'pending').map((e) => e.id),
                    'present',
                  )
                }
              >
                Mark remaining present
              </button>
              <button
                className="btn btn-ghost"
                disabled={!undo.length || busy}
                onClick={() => {
                  set(undo.at(-1));
                  remember(undo.slice(0, -1));
                }}
              >
                Undo
              </button>
            </>
          )}
        </div>
        {!visible.length && <p>No matching students.</p>}
        <div className="att-scroll">
          {visible.map((s, index) => {
            const e = entries[s.i];
            return (
              <div className="att-row" data-status={e.status} key={s.id}>
                {editable && (
                  <input
                    type="checkbox"
                    aria-label={'Select ' + s.name}
                    checked={selection.includes(s.id)}
                    disabled={s.od || busy}
                    onChange={() =>
                      select((old) => (old.includes(s.id) ? old.filter((id) => id !== s.id) : [...old, s.id]))
                    }
                  />
                )}
                {index < 6 || selection.includes(s.id) ? (
                  <StudentPhoto student={s} />
                ) : (
                  <b className="att-tag">{s.i + 1}</b>
                )}
                <div className="att-name">
                  <strong>{s.name}</strong>
                  <small>
                    {s.roll_no} · {s.reg_no || 'No register number'} · {s.section}
                  </small>
                </div>
                {s.reconcile && <b>Reconcile OD</b>}
                {editable && !s.od ? (
                  <div className="att-line">
                    <select
                      aria-label={'Status for ' + s.name}
                      value={e.status}
                      disabled={busy}
                      onChange={(ev) => update([s.id], ev.target.value)}
                    >
                      {Object.entries(labels)
                        .filter(([k]) => k !== 'od' && (!final || k !== 'pending'))
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                    </select>
                    {['absent', 'leave', 'medical'].includes(e.status) && (
                      <input
                        maxLength={250}
                        placeholder="Reason (optional)"
                        aria-label={'Reason for ' + s.name}
                        value={e.reason}
                        disabled={busy}
                        onChange={(ev) => update([s.id], null, ev.target.value)}
                      />
                    )}
                  </div>
                ) : (
                  <span className={'att-tag ' + e.status}>
                    {labels[e.status]} {e.reason}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {final && (head || !sheet.request) && (
          <label>
            Correction reason
            <input
              value={why}
              maxLength={250}
              placeholder="Describe the change and why it is needed"
              onChange={(e) => reason(e.target.value)}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="att-warning">
            {error}
          </p>
        )}
        <div className="att-line att-footer">
          {editable && !final && (
            <button
              className="btn btn-secondary"
              disabled={busy || !entries.length}
              onClick={() => save('draft')}
            >
              Save draft
            </button>
          )}
          {editable && (
            <button
              className="btn btn-primary"
              disabled={busy || !entries.length || !!counts.Pending || (final && !why.trim())}
              onClick={() => ask(true)}
            >
              {final ? 'Review correction' : 'Review attendance'}
            </button>
          )}
          {final && !head && !sheet.request && (
            <button
              className="btn btn-secondary"
              disabled={busy || !why.trim()}
              onClick={() => save('request')}
            >
              Request correction
            </button>
          )}
        </div>
      </section>
      {confirm && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={() => ask(false)}
        >
          <h2>Confirm {final ? 'correction' : 'attendance'}</h2>
          <p>
            {dateText(date)} · {section} · {term.batch}
          </p>
          {Object.entries(counts).map(([k, v]) => (
            <div key={k} className="att-line">
              <span>{k}</span>
              <b>{v}</b>
            </div>
          ))}
          <p>Final marks update attendance and send applicable alerts.</p>
          <div className="att-line">
            <button className="btn btn-secondary" disabled={busy} onClick={() => ask(false)}>
              Back
            </button>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => save(final ? 'correct' : 'submit')}
            >
              {busy ? 'Saving…' : final ? 'Confirm correction' : 'Confirm submission'}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
