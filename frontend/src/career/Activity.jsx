import { useState } from 'react';
import { CalendarClock, FileText } from 'lucide-react';
import { reminderTypes } from '../../../backend/career/service.mjs';
import { dayLabel } from './Reports';

export function Source({ origin, date }) {
  if (!origin?.original)
    return (
      <p>
        {origin?.source || 'Existing record'} · {dayLabel(date)}
      </p>
    );
  return (
    <details className="cr-origin">
      <summary>
        <FileText size={15} /> Original posting · {origin.source}
      </summary>
      <p>{[origin.state, origin.filename, date && dayLabel(date)].filter(Boolean).join(' · ')}</p>
      {origin.reference && (
        <a href={origin.reference} target="_blank" rel="noreferrer">
          Original link
        </a>
      )}
      <pre>{origin.original}</pre>
    </details>
  );
}

export function Activity({ app, data, run }) {
  const [dates, setDates] = useState(app.reminders || {});
  const entries = data.activity?.filter((row) => row.app_id === app.id) || [];
  return (
    <>
      <form
        className="card cr-stack"
        onSubmit={(e) => {
          e.preventDefault();
          run(async (call) => {
            await call('reminders', { app_id: app.id, reminders: dates });
            return 'Personal reminders saved.';
          });
        }}
      >
        <div>
          <h2>
            <CalendarClock size={19} />
            Personal reminders
          </h2>
          <p>
            Upcoming dates appear on your dashboard. Clear a date to remove it. Job deadlines and
            scheduled interviews appear automatically.
          </p>
        </div>
        <div className="cr-fields">
          {Object.entries(reminderTypes).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="date"
                value={dates[key] || ''}
                onChange={(e) => setDates({ ...dates, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <button className="btn btn-secondary">Save reminders</button>
      </form>
      <section className="card">
        <h2>Activity history</h2>
        {!entries.length && <p>Edits, interviews and reminders will appear here.</p>}
        {entries.map((row) => (
          <details className="cr-item" key={row.id}>
            <summary>
              {row.kind} · {new Date(row.created_at).toLocaleString('en-IN')}
            </summary>
            {Object.entries(row.details).map(
              ([key, value]) =>
                value && (
                  <div key={key}>
                    <strong>{key === 'resume' ? 'Previous resume' : key}</strong>
                    {typeof value === 'object' ? (
                      Object.entries(value)
                        .filter(([, v]) => v)
                        .map(([field, v]) => (
                          <p key={field}>
                            {field} · {String(v)}
                          </p>
                        ))
                    ) : (
                      <p>
                        {key === 'resume'
                          ? data.resumes.find((r) => r.id === value)?.name || value
                          : value}
                      </p>
                    )}
                  </div>
                ),
            )}
          </details>
        ))}
      </section>
    </>
  );
}
