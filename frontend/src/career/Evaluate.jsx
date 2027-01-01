import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GitCompareArrows, Layers } from 'lucide-react';
import { compare, frequencies, mean } from '../../../backend/career/match.mjs';
import { Comparison, detail, pct, Tags, dayLabel } from './Reports';

function Summary({ reports }) {
  const [index, select] = useState(1);
  const baseline = reports[0];
  const revised = reports[index];
  const comparable = baseline.rows
    .filter((r) =>
      reports.every((set) => set.rows.some((other) => other.app_id === r.app_id && other.result)),
    )
    .map((r) => r.app_id);
  const stats = reports.map((set) => {
    const rows = set.rows
      .filter((r) => comparable.includes(r.app_id))
      .sort((a, b) => b.result.score - a.result.score);
    return { ...set, rows, average: mean(rows.map((r) => r.result.score)) };
  });
  const best = Math.max(...stats.map((s) => s.average));
  const differences = revised
    ? baseline.rows.flatMap((row) => {
        const next = revised.rows.find((r) => r.app_id === row.app_id);
        return row.result && next?.result ? [{ ...row, change: compare(row.result, next.result) }] : [];
      })
    : [];
  const higher = differences.filter((d) => d.change.delta > 0).length;
  const lower = differences.filter((d) => d.change.delta < 0).length;
  const results = reports.flatMap((set) => set.rows.filter((r) => r.result).map((r) => r.result));
  const common = (k) =>
    frequencies(results.flatMap((r) => r[k]))
      .slice(0, 8)
      .map(([word, count]) => word + ' · ' + count);
  return (
    <>
      <section className="card cr-stack">
        <div>
          <p className="kicker">Internal resume compatibility estimate</p>
          <h2>Comparison report</h2>
          <p>
            {comparable.length} of {baseline.rows.length} jobs scored across every version. Averages use
            only those shared jobs. Statuses reflect your manual updates.
          </p>
        </div>
        <div className="cr-grid">
          {stats.map((set) => (
            <article key={set.id} className="cr-summary">
              <div className="between">
                <h3>{set.name}</h3>
                {set.average !== null && set.average === best && (
                  <span className="cr-pill">Highest mean</span>
                )}
              </div>
              <strong className="cr-score">{pct(set.average)}</strong> average
              {!!set.rows.length && (
                <>
                  <p>
                    High {pct(set.rows[0].result.score)} · Low {pct(set.rows.at(-1).result.score)}
                  </p>
                  <p>
                    Best match · {set.rows[0].snapshot.company} · {set.rows[0].snapshot.title}
                  </p>
                </>
              )}
            </article>
          ))}
        </div>
        {revised && (
          <>
            {reports.length > 2 && (
              <label>
                Compare {baseline.name} with
                <select value={index} onChange={(e) => select(+e.target.value)}>
                  {reports.slice(1).map((r, i) => (
                    <option value={i + 1} key={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div>
              <h3>
                {baseline.name} → {revised.name}
              </h3>
              <p>
                {higher} improved · {lower} reduced · {differences.length - higher - lower} unchanged
              </p>
              <p>
                {!differences.length
                  ? 'Resolve the unscored jobs to compare versions.'
                  : higher && lower
                    ? 'Keep both versions. Each covers terms the other misses. Choose by role and check the evidence below.'
                    : higher || lower
                      ? 'Review ' +
                        (higher ? revised.name : baseline.name) +
                        ' first for this set. Verify the stronger matches against your actual work.'
                      : 'Both versions scored equally. Choose the one with clearer examples.'}
              </p>
            </div>
            {differences.map(({ app_id, snapshot, change }) => (
              <details key={app_id}>
                <summary>
                  {snapshot.company} · {snapshot.title} · {change.delta > 0 ? '+' : ''}
                  {change.delta} points
                </summary>
                <Comparison change={change} from={baseline.name} to={revised.name} />
              </details>
            ))}
          </>
        )}
        <Tags title="Most frequent matching skills" values={common('matched')} tone="hit" />
        <Tags title="Most frequent gaps" values={common('missing')} tone="gap" />
        <Tags title="Most frequent matched keywords" values={common('keywords')} />
      </section>
      <section className="card cr-stack">
        <h2>Estimates by job</h2>
        <div className="cr-scroll" tabIndex={0} role="region" aria-label="Comparison results">
          <table>
            <thead>
              <tr>
                {[
                  'Company & role',
                  'Version',
                  'Estimate',
                  'Matching skills',
                  'Missing skills',
                  'Status',
                  'Analyzed',
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reports.flatMap((set) =>
                set.rows.map(({ app_id, snapshot, source, result, error, status }) => (
                  <tr key={set.id + app_id}>
                    <td>
                      <Link to={detail(app_id)}>
                        {snapshot.company} · {snapshot.title}
                      </Link>
                      <p>{source || 'Unspecified source'}</p>
                    </td>
                    <td>{set.name}</td>
                    <td>{error || pct(result.score)}</td>
                    <td>{result?.matched.join(', ') || '—'}</td>
                    <td>{result?.missing.join(', ') || '—'}</td>
                    <td>{status}</td>
                    <td>{dayLabel(set.analyzed_at)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default function Evaluate({ data, demo, run }) {
  const [params] = useSearchParams();
  const selected =
    data.resumes.find((r) => r.id === params.get('version')) || data.resumes.find((r) => r.is_default);
  const [versions, setVersions] = useState(selected ? [selected.id] : []);
  const [ids, setIds] = useState(() => data.applications.slice(0, 20).map((a) => a.id));
  const [reports, setReports] = useState(null);
  const region = useRef(null);
  function toggle(items, key, set) {
    setReports(null);
    set(items.includes(key) ? items.filter((i) => i !== key) : [...items, key]);
  }
  function evaluate() {
    setReports(null);
    run(async (call) => {
      const next = [];
      for (const id of versions) {
        const report = await call('evaluate', { ids, resume_id: id });
        next.push({ ...report, id, name: data.resumes.find((r) => r.id === id).name });
      }
      setReports(next);
      requestAnimationFrame(() => region.current?.focus());
      return 'Comparison ready. Your selected application resumes and statuses are unchanged.';
    });
  }
  return (
    <div className="cr-stack">
      <div>
        <p className="kicker">Resume comparison</p>
        <h2>Which version fits each job?</h2>
        <p>
          Choose up to 20 saved postings. The first version you select is the baseline. Review changes in
          skills, keywords and project evidence.
        </p>
      </div>
      <div className="cr-grid">
        <section className="card">
          <h2>
            <Layers size={18} />
            Resume versions
          </h2>
          <p>
            {demo ? 'Use fictional resumes for this demo.' : 'Only your private versions appear here.'}
          </p>
          <div className="cr-picks">
            {data.resumes.map((r) => (
              <label className="cr-check" key={r.id}>
                <input
                  type="checkbox"
                  checked={versions.includes(r.id)}
                  onChange={() => toggle(versions, r.id, setVersions)}
                />
                {r.name} {versions[0] === r.id && <span className="cr-pill">Baseline</span>}
              </label>
            ))}
          </div>
          <Link to="/career?view=resumes">Add a version</Link>
        </section>
        <section className="card">
          <div className="between">
            <h2>Saved jobs · {ids.length}/20</h2>
            {!!data.applications.length && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setIds(ids.length ? [] : data.applications.slice(0, 20).map((a) => a.id));
                  setReports(null);
                }}
              >
                {ids.length ? 'Clear selection' : 'Select latest 20'}
              </button>
            )}
          </div>
          <div className="cr-picks">
            {data.applications.map((a) => (
              <label key={a.id} className="cr-check">
                <input
                  type="checkbox"
                  checked={ids.includes(a.id)}
                  disabled={ids.length >= 20 && !ids.includes(a.id)}
                  onChange={() => toggle(ids, a.id, setIds)}
                />
                {a.job.company} · {a.job.title}
              </label>
            ))}
          </div>
          <Link to="/career?view=new">Add a job</Link>
        </section>
      </div>
      <div className="cr-actions">
        <button className="btn btn-primary" disabled={!ids.length || !versions.length} onClick={evaluate}>
          <GitCompareArrows size={16} />
          Evaluate selection
        </button>
        <small>Text overlap helps you review a resume. Only employers determine outcomes.</small>
      </div>
      {reports && (
        <div className="cr-stack" tabIndex={-1} ref={region}>
          <Summary reports={reports} />
        </div>
      )}
    </div>
  );
}
