import { useState } from 'react';
import { Wait, Metrics, Select, Trend } from './common';
import { api, useLoad, quick, risks, reports, rate, dateText, kinds, today, working } from './data';
import History from './History';

function Download({ filters, report, setReport, format, setFormat }) {
  const [busy, lock] = useState(false),
    [error, fail] = useState('');
  async function download() {
    lock(true);
    fail('');
    try {
      const blob = await api('report', { ...filters, report, format });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'attendance-' + report + '.' + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      fail(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="att-line">
      {report !== 'Individual' && (
        <Select
          label="Report type"
          value={report}
          options={reports.filter((r) => r !== 'Individual')}
          onChange={setReport}
        />
      )}
      <Select
        label="File format"
        options={['pdf', 'csv', 'xlsx'].map((f) => [f, f.toUpperCase()])}
        value={format}
        onChange={setFormat}
      />
      <button className="btn btn-primary" onClick={download} disabled={busy}>
        {busy ? 'Generating…' : 'Download Attendance Report'}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default function Overview({ term, head, section, date, revision, open, exportOptions }) {
  const [filters, set] = useState({ page: 1, quick: quick[0] });
  const [detail, show] = useState('');
  const params = { ...filters, term: term.id, date, section: section || undefined };
  const { data, error } = useLoad('summary', params, revision);
  const update = (key, value) => set({ ...filters, [key]: value, page: 1 });
  const [advisors, cache] = useState([]);
  const t = data?.totals;
  return (
    <>
      <section className="card">
        <div className="att-line">
          <label style={{ flex: 1 }}>
            Search students
            <input
              type="search"
              placeholder="Name, register or roll number"
              value={filters.search || ''}
              onChange={(e) => update('search', e.target.value)}
            />
          </label>
          {['from', 'to'].map((k) => (
            <label key={k}>
              {k === 'from' ? 'From' : 'Through'}
              <input
                type="date"
                value={filters[k] || ''}
                min={term.starts}
                max={term.ends}
                onChange={(e) => update(k, e.target.value)}
              />
            </label>
          ))}
          <button className="btn btn-secondary" onClick={() => set({ page: 1, quick: quick[0] })}>
            Reset filters
          </button>
        </div>
        <details>
          <summary>Advisor, risk and numerical filters</summary>
          <div className="att-fields">
            <Select
              label="Advisor"
              empty="All advisors"
              options={data?.advisors || advisors}
              value={filters.advisor}
              onChange={(v) => {
                cache(data?.advisors || []);
                update('advisor', v);
              }}
            />
            <Select
              label="Risk"
              empty="Any risk"
              options={risks}
              value={filters.risk}
              onChange={(v) => update('risk', v)}
            />
            {Object.entries({
              minPct: 'Min %',
              maxPct: 'Max %',
              minDays: 'Min absences',
              maxDays: 'Max absences',
            }).map(([k, v]) => (
              <label key={k}>
                {v}
                <input
                  type="number"
                  min="0"
                  max={k.endsWith('Pct') ? 100 : 367}
                  value={filters[k] ?? ''}
                  onChange={(e) => update(k, e.target.value)}
                />
              </label>
            ))}
          </div>
        </details>
        <div className="att-pills">
          {quick.map((q) => (
            <button
              className={'btn btn-sm ' + (q === filters.quick ? 'btn-primary' : 'btn-secondary')}
              aria-pressed={q === filters.quick}
              key={q}
              onClick={() => update('quick', q)}
            >
              {q}
            </button>
          ))}
        </div>
      </section>
      {!data ? (
        <Wait error={error} />
      ) : (
        <>
          <div className="att-summary">
            <Metrics
              values={{
                Students: t.students,
                'Present today': t.todayPresent,
                'Absent today': t.todayAbsent,
                Attendance: rate(t.percent),
                'Approaching limit': data.distribution[risks[1]],
                'Extended leave': t.extended,
                'At maximum': data.distribution[risks[4]],
                'Over limit': data.distribution[risks[5]],
                'Pending classes': data.pending.length,
              }}
            />
          </div>
          <section className="card">
            <div className="att-line">
              <h3>{head ? 'Department' : 'Class'} register</h3>
              <Select
                label="Sort by"
                options={Object.entries({
                  roll_no: 'Roll',
                  name: 'Name',
                  percent: 'Attendance',
                  absent: 'Absences',
                  section: 'Section',
                  level: 'Risk',
                  updated: 'Last update',
                })}
                value={filters.sort || 'roll_no'}
                onChange={(v) => update('sort', v)}
              />
              <button className="btn btn-ghost" onClick={() => update('desc', !filters.desc)}>
                {filters.desc ? 'Descending' : 'Ascending'}
              </button>
            </div>
            <p>
              Counts and rates reflect the selected period. Absences include policy-counted leave. Risk and
              allowance use the whole semester. Extended leave includes everyone above {term.warning} days.
            </p>
            <div className="att-wide">
              <table>
                <thead>
                  <tr>
                    {[
                      'Student',
                      'Register',
                      'Section',
                      'Days',
                      'Present',
                      'OD',
                      'Absences',
                      'Rate',
                      'Left',
                      'Advisor',
                      'Risk',
                      'Updated',
                      'History',
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <b>{r.name}</b>
                        <small>{r.roll_no}</small>
                      </td>
                      <td>{r.reg_no || '—'}</td>
                      <td>{r.section}</td>
                      <td>{r.completed}</td>
                      <td>{r.present}</td>
                      <td>{r.od}</td>
                      <td>{r.absent}</td>
                      <td>{rate(r.percent)}</td>
                      <td>{r.left}</td>
                      <td>{r.advisor || '—'}</td>
                      <td>
                        <span className={'att-tag ' + (r.level >= 4 ? 'absent' : r.level ? 'leave' : '')}>
                          {r.risk}
                        </span>
                      </td>
                      <td>
                        {r.updated
                          ? dateText(
                              new Date(r.updated).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }),
                            )
                          : '—'}
                      </td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => show(r.id)}>
                          View details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!t.students && <p>No students match these filters.</p>}
            {data.pages > 1 && (
              <div className="att-line">
                <button
                  className="btn btn-secondary"
                  disabled={filters.page === 1}
                  onClick={() => set({ ...filters, page: filters.page - 1 })}
                >
                  Previous
                </button>
                {filters.page} / {data.pages}
                <button
                  className="btn btn-secondary"
                  disabled={filters.page >= data.pages}
                  onClick={() => set({ ...filters, page: filters.page + 1 })}
                >
                  Next
                </button>
              </div>
            )}
            {head && (
              <>
                <p>
                  Daily, weekly and monthly reports use the date selected above, within the filters. Use View
                  details for individual exports.
                </p>
                <Download filters={params} {...exportOptions} />
              </>
            )}
          </section>
          <div className="att-duo">
            <Trend title="Daily attendance" data={data.daily} />
            <Trend title="Monthly attendance" data={data.monthly} />
            <Trend title="Class comparison" data={data.classes} />
            <section className="card">
              <h3>Attendance distribution</h3>
              <p>
                {t.present} present · {t.absent} counted absences · {t.od} approved OD · {t.repeated} students
                absent at least twice
              </p>
              {Object.entries(data.distribution).map(([k, v]) => (
                <div key={k} className="att-line">
                  <span>{k}</span>
                  <meter min={0} max={t.students || 1} value={v} />
                  <strong>{v}</strong>
                </div>
              ))}
            </section>
          </div>
          <section className="card">
            <h3>Submissions and correction requests</h3>
            <p>
              {!working(term, data.calendar, today())
                ? 'No register due today.'
                : data.pending.length
                  ? 'Pending today · ' + data.pending.join(', ')
                  : 'All classes submitted today.'}
            </p>
            {data.sheets.some((s) => s.reconcile) && (
              <p className="att-warning">
                Late OD approvals need review. Open the flagged registers and confirm a correction.
              </p>
            )}
            <div className="att-scroll">
              {[...data.sheets]
                .sort(
                  (a, b) =>
                    Number(!!(b.request || b.reconcile)) - Number(!!(a.request || a.reconcile)) ||
                    b.day.localeCompare(a.day),
                )
                .map((s) => (
                  <div className="att-row" key={s.day + s.section}>
                    <b>
                      {dateText(s.day)} · {s.section}
                    </b>
                    <span>
                      {s.submitted ? 'Submitted' : 'Draft'} · {s.author || 'Staff'}
                    </span>
                    {s.reconcile && <strong>OD reconciliation needed</strong>}
                    {s.request && <strong>Correction requested · {s.request}</strong>}
                    <button className="btn btn-secondary btn-sm" onClick={() => open(s)}>
                      Open register
                    </button>
                  </div>
                ))}
            </div>
            {!data.sheets.length && <p>No attendance saved yet.</p>}
            <details>
              <summary>Calendar exceptions</summary>
              {Object.entries(data.calendar).map(([d, c]) => (
                <p key={d}>
                  {dateText(d)} · {kinds[c.kind]} · {c.reason}
                </p>
              ))}
            </details>
          </section>
          {detail && (
            <dialog
              className="att-detail"
              ref={(d) => {
                if (d && !d.open) d.showModal();
              }}
              onCancel={() => show('')}
            >
              <button className="btn btn-secondary" onClick={() => show('')}>
                Close details
              </button>
              {head && (
                <Download
                  filters={{ ...params, student: detail }}
                  report="Individual"
                  format={exportOptions.format}
                  setFormat={exportOptions.setFormat}
                />
              )}
              <History student={detail} term={term} revision={revision} />
            </dialog>
          )}
        </>
      )}
    </>
  );
}
