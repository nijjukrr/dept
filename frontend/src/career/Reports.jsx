import { ArrowUpRight, CalendarClock, ChartNoAxesColumn, Target } from 'lucide-react';
import { reminderTypes, sameJob } from '../../../backend/career/service.mjs';
import { mean, frequencies } from '../../../backend/career/match.mjs';
import { Link } from 'react-router-dom';
import { downloadReminder } from './calendar.mjs';

export const dayLabel = (value) =>
  value
    ? new Date(value.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';
export const pct = (value) => (Number.isFinite(value) ? value + '%' : '—');
export const detail = (id) => '/career?view=details&id=' + id;

function Bars({ title, items, percent = false, note }) {
  const max = percent ? 100 : Math.max(1, ...items.map(([, value]) => value));
  return (
    <section className="card cr-chart">
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      {items.length ? (
        <ol>
          {items.map(([name, value], i) => (
            <li key={i}>
              <div className="between">
                <span>{name}</span>
                <strong>{percent ? pct(value) : value}</strong>
              </div>
              <div className="cr-track" aria-hidden="true">
                <i style={{ width: (value / max) * 100 + '%' }} />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p>No data yet</p>
      )}
    </section>
  );
}
function Upcoming({ data }) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
  const items = [];
  for (const app of data.applications) {
    if (['Withdrawn', 'Offer', 'Rejected'].includes(app.status)) continue;
    function add(date, label, key = 'deadline') {
      if (date >= today) items.push({ date, label, id: app.id, job: app.job, key });
    }
    if (['Saved', 'Preparing'].includes(app.status)) add(app.job.deadline, 'Apply by');
    for (const [key, label] of Object.entries(reminderTypes)) add(app.reminders?.[key], label, key);
    for (const { id, details: d } of data.interviews.filter((i) => i.app_id === app.id)) {
      if (d.result === 'Scheduled') add(d.date, d.round, id);
      if (d.result !== 'Cancelled') add(d.followup, 'Follow up', id + '-followup');
    }
  }
  return (
    <section className="card cr-dates">
      <h2>
        <CalendarClock size={18} /> Coming up
      </h2>
      {!items.length && <p>No upcoming deadlines, interviews or follow-ups.</p>}
      {items
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((item) => {
          const { date, label, id, job, key } = item;
          const days = (Date.parse(date) - Date.parse(today)) / 86400000;
          return (
            <div className="cr-due" key={id + key}>
              <Link to={detail(id)} className="between">
                <span>
                  {label} · {job.company} · {job.title}
                </span>
                <time dateTime={date}>
                  {days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : dayLabel(date)}
                </time>
              </Link>
              <button
                className="btn btn-ghost"
                onClick={() => downloadReminder(item)}
                aria-label={'Download reminder for ' + job.company + ' ' + label}
              >
                Calendar (.ics)
              </button>
            </div>
          );
        })}
    </section>
  );
}

export function Reports({ data, analytics = false }) {
  const s = data.stats;
  const versions = [...s.versions].sort((a, b) => b[1] - a[1]);
  const best = versions
    .filter((v) => v[1] === versions[0]?.[1])
    .map((v) => v[0])
    .join(', ');
  const movement = [];
  const byID = new Map(data.resumes.map((r) => [r.id, r]));
  for (const a of data.applications) {
    const rows = data.analyses
      .filter((x) => x.app_id === a.id && sameJob(x.snapshot, a.job))
      .sort((x, y) => byID.get(x.resume_id)?.created_at.localeCompare(byID.get(y.resume_id)?.created_at));
    if (rows.length > 1) {
      const delta = rows.at(-1).result.score - rows[0].result.score;
      movement.push(delta > 0 ? 'Improved' : delta < 0 ? 'Reduced' : 'Unchanged');
    }
  }
  if (analytics)
    return (
      <div className="cr-stack">
        <div>
          <h2>Personal analytics</h2>
          <p>Compatibility measures resume wording. Application outcomes come from your own updates.</p>
        </div>
        <div className="cr-grid">
          <Bars title="Applications by status" items={s.statuses} />
          <Bars title="Applications by source" items={s.sources} />
          <Bars
            title="Compatibility by company"
            items={frequencies(data.applications.filter((a) => a.analysis).map((a) => a.job.company)).map(
              ([company]) => [
                company,
                mean(
                  data.applications
                    .filter((a) => a.job.company === company && a.analysis)
                    .map((a) => a.analysis.score),
                ),
              ],
            )}
            percent
          />
          <Bars
            title="Compatibility over time"
            note="Monthly mean of saved analyses"
            items={s.trend}
            percent
          />
          <Bars title="Skill gap frequency" items={s.gaps} />
          <Bars title="Resume version comparison" items={versions} percent />
          <Bars
            title="Changes in relevance"
            note="Oldest versus newest evaluated version on each current posting"
            items={frequencies(movement)}
          />
          <Bars title="Conversion from submitted" items={s.conversions} percent />
          <Bars title="Applications over time" items={s.months} />
        </div>
      </div>
    );
  return (
    <div className="cr-stack">
      {!s.total && (
        <section className="card cr-start">
          <ChartNoAxesColumn size={32} />
          <h2>{data.resumes.length ? 'Bring in your first opportunity' : 'Start with a resume'}</h2>
          <p>Save a version, import a posting and check which skills your resume demonstrates.</p>
          <Link
            className="btn btn-primary"
            to={data.resumes.length ? '/career?view=new' : '/career?view=resumes'}
          >
            {data.resumes.length ? 'Add application' : 'Add a resume'}
            <ArrowUpRight size={16} />
          </Link>
        </section>
      )}
      <section aria-label="Application totals" className="cr-metrics">
        {[
          ['Saved opportunities', s.total],
          ['Applications', s.submitted],
          ['Active', s.active],
          ['Avg. compatibility', pct(s.average)],
          ['Shortlisted', s.shortlisted],
          ['Interviews', s.interviews],
          ['Offers', s.offers],
          ['Rejections', s.rejected],
        ].map(([key, value]) => (
          <div key={key}>
            <span>{key}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>
      {!!s.total && (
        <>
          <div className="cr-grid">
            <section className="card cr-highlight">
              <h2>
                <Target size={19} />
                Strongest match
              </h2>
              <h3>{s.best || 'No estimates yet'}</h3>
              <p>Highest mean compatibility</p>
              <strong>{best ? best + ' · ' + pct(versions[0][1]) : 'No versions evaluated'}</strong>
              <div className="cr-actions">
                <Link to="/career?view=evaluate">Compare versions →</Link>
              </div>
            </section>
            <Upcoming data={data} />
            <section className="card">
              <h2>Recent postings</h2>
              {data.applications.slice(0, 5).map((a) => (
                <div className="cr-item" key={a.id}>
                  <Link to={detail(a.id)}>
                    {a.job.company} · {a.job.title}
                  </Link>
                  <p>
                    {a.origin?.source || 'Existing job'} · {dayLabel(a.created_at)} · {a.status}
                  </p>
                </div>
              ))}
            </section>
            <Bars title="Most common missing skills" items={s.gaps.slice(0, 6)} />
          </div>
        </>
      )}
    </div>
  );
}
export function Gaps({ stats }) {
  return (
    <div className="cr-grid">
      <Bars title="Skills across job descriptions" items={stats.skills} />
      <Bars title="Missing from selected resumes" items={stats.gaps} />
      <section className="card">
        <h2>Preparation priorities</h2>
        <p>Practice the most frequent gaps first. Only list skills you can demonstrate.</p>
        {stats.gaps.slice(0, 5).map(([name, n]) => (
          <p key={name}>
            <strong>{name}</strong> · {n} {n === 1 ? 'role' : 'roles'} — build a small example and explain
            the decisions you made.
          </p>
        ))}
        {!stats.gaps.length && <p>No skill gaps recorded.</p>}
      </section>
    </div>
  );
}
export function Tags({ title, values, tone }) {
  return (
    <div className="cr-tags">
      <h3>{title}</h3>
      {values.length ? (
        values.map((v) => (
          <span key={v} className={tone}>
            {v}
          </span>
        ))
      ) : (
        <p>None detected</p>
      )}
    </div>
  );
}
function PostingEvidence({ result, posting }) {
  const hits = new Set([...result.matched, ...result.keywords].map((t) => t.toLowerCase()));
  const terms = [...new Set([...hits, ...result.missing, ...result.missingKeywords])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!terms.length || !posting) return null;
  const pattern = terms.map((term) => term.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('|');
  const parts = posting.split(new RegExp('(?<![\\w+#])(' + pattern + ')(?![\\w+#])', 'gi'));
  return (
    <details className="cr-evidence">
      <summary>See keywords in the posting</summary>
      <p>
        <mark className="cr-hit">Matched</mark> <mark>Missing</mark> · Highlights show exact wording. The
        estimate also recognizes common aliases.
      </p>
      <div>
        {parts.map((text, i) =>
          i % 2 ? (
            <mark key={i} className={hits.has(text.toLowerCase()) ? 'cr-hit' : ''}>
              {text}
            </mark>
          ) : (
            text
          ),
        )}
      </div>
    </details>
  );
}
export function Result({ result: r, name, posting }) {
  return (
    <section className="card cr-stack">
      <div className="between">
        <div>
          <p>Internal resume compatibility estimate</p>
          <h2>{name}</h2>
        </div>
        <strong className="cr-ring" style={{ '--match': r.score + '%' }}>
          <span className="cr-score">{pct(r.score)}</span>
        </strong>
      </div>
      <p>
        This estimates text relevance. Employers may score differently. Confirm inferred requirements
        against the posting.
      </p>
      <div className="cr-summary">
        <h3>Analysis complete · {r.factors.filter((f) => f.weight).length} factors scored</h3>
        <p>
          {r.missing.length
            ? 'Check whether you have a real project using ' +
              r.missing.slice(0, 3).join(', ') +
              '. Include your contribution and result only if you can demonstrate them.'
            : 'Make your strongest evidence easy to find. Describe one project with a specific, verifiable result.'}
        </p>
      </div>
      <PostingEvidence result={r} posting={posting} />
      <Tags title="Skills in job" values={r.required} />
      <Tags title="Matching skills" values={r.matched} tone="hit" />
      <Tags title="Missing skills" values={r.missing} tone="gap" />
      <Tags title="Matching keywords" values={r.keywords} />
      <Tags title="Missing keywords" values={r.missingKeywords} />
      <details open>
        <summary>How the score works</summary>
        <p>
          Each factor measures terms present out of terms sought. The estimate averages the percentages
          using the weights below. Unavailable factors have zero weight.
        </p>
        {r.factors.map((f) => (
          <div key={f.name} className="cr-factor">
            <div className="between">
              <strong>
                {f.name} · weight {f.weight}
              </strong>
              <span>
                {f.matched.length}/{f.total} · {pct(f.percent)}
              </span>
            </div>
            {f.total > 0 && (
              <div className="cr-track">
                <i style={{ width: pct(f.percent) }} />
              </div>
            )}
            {!!f.matched.length && <small>{f.matched.join(', ')}</small>}
          </div>
        ))}
        <p>
          Projects and experience use only those sections. Education checks qualification terms. The score
          cannot verify proficiency or years worked.
        </p>
      </details>
      <Tags title="Formatting checks" values={r.warnings} tone="gap" />
    </section>
  );
}
export function Comparison({ change: c, from, to }) {
  return (
    <section className="card cr-stack">
      <p className="kicker">Version comparison</p>
      <h2>
        {from} {pct(c.previous)} → {to} {pct(c.next)}
      </h2>
      <strong>
        {c.delta > 0 ? 'Relevance improved' : c.delta < 0 ? 'Relevance reduced' : 'No change in score'} ·{' '}
        {c.delta > 0 ? '+' : ''}
        {c.delta} points
      </strong>
      <p>
        {c.delta
          ? (c.delta > 0 ? to : from) +
            ' has closer wording for this role. Check the changed evidence before deciding.'
          : 'Neither version has a higher estimate.'}
      </p>
      {c.changes.length > 0 && (
        <p>
          {c.changes.map((f) => f.name + ' ' + (f.delta > 0 ? '+' : '') + f.delta + ' pp').join(' · ')} on
          the same job description.
        </p>
      )}
      <div className="cr-grid">
        <Tags title="Newly matched skills" values={c.gained} tone="hit" />
        <Tags title="Newly missing skills" values={c.lost} tone="gap" />
        <Tags title="Added keywords" values={c.added} />
        <Tags title="Removed keywords" values={c.removed} />
      </div>
    </section>
  );
}
