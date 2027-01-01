import { ArrowUpRight, CalendarClock, ChartNoAxesColumn, Target } from 'lucide-react';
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

export function Reports({ data, staff }) {
  const s = data.stats;
  return (
    <div className="cr-stack">
      <section aria-label="Application totals" className="cr-metrics">
        {[
          ['Applications', s.total],
          ['Active', s.active],
          ['Submitted', s.submitted],
          ['Avg. ATS estimate', pct(s.average)],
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
      <p>
        Each milestone counts distinct applications. Submitted includes later stages. Internal ATS
        estimates measure text overlap.
      </p>
      {!s.total ? (
        <section className="card cr-start">
          <ChartNoAxesColumn size={32} />
          <h2>{staff ? 'No applications in your assigned group' : 'Start with a resume'}</h2>
          <p>
            {staff
              ? 'Charts appear when students start tracking jobs.'
              : 'Name a version, then paste a job description to check how well they match.'}
          </p>
          {!staff && (
            <Link
              className="btn btn-primary"
              to={data.resumes.length ? '/career?view=new' : '/career?view=resumes'}
            >
              {data.resumes.length ? 'Add application' : 'Add a resume'}
              <ArrowUpRight size={16} />
            </Link>
          )}
        </section>
      ) : (
        <>
          {!staff && (
            <div className="cr-grid">
              <section className="card cr-highlight">
                <h2>
                  <Target size={19} /> Best match
                </h2>
                <h3>{s.best || 'No estimate yet'}</h3>
                <p>Most frequent gap</p>
                <strong>{s.gaps[0]?.[0] || 'None detected'}</strong>
              </section>
              <Upcoming data={data} />
            </div>
          )}
          <div className="cr-grid">
            <Bars title="Applications by status" items={s.statuses} />
            <Bars
              title="Conversion from submitted"
              items={s.conversions}
              percent
              note="Share reaching interview or offer"
            />
            {staff ? (
              <>
                <Bars title="Applications by company" items={s.companies} />
                <Bars title="Applications by role" items={s.roles} />
              </>
            ) : (
              <>
                <Bars title="ATS estimate by company" items={s.scores} percent />
                <Bars
                  title="Resume performance"
                  note="Mean across distinct saved analyses per version"
                  items={s.versions}
                  percent
                />
              </>
            )}
            <Bars title="Applications over time" items={s.months} />
            <Bars title="Skill gaps" items={s.gaps} />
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
export function Result({ result: r, name }) {
  return (
    <section className="card cr-stack">
      <div className="between">
        <div>
          <p>Internal ATS estimate</p>
          <h2>{name}</h2>
        </div>
        <strong className="cr-score">{pct(r.score)}</strong>
      </div>
      <p>
        This estimates text relevance. Employers may score differently. Confirm inferred requirements
        against the posting.
      </p>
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
