import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Select, Wait } from '../attendance/common';
import { useLoad, today, dateText } from '../attendance/data';
import Register from '../attendance/Register';
import History from '../attendance/History';
import Policy from '../attendance/Policy';
import Overview from '../attendance/Overview';
import '../attendance/style.css';

export default function Attendance() {
  const [params] = useSearchParams();
  const link = params.get('term');
  return <Workspace key={link} link={link} />;
}
function Workspace({ link }) {
  const { user } = useAuth();
  const [revision, bump] = useState(0),
    [message, notify] = useState('');
  const [id, choose] = useState(link);
  // Filters and section changes remount the report controls while results load.
  const [report, setReport] = useState('Semester');
  const [format, setFormat] = useState('pdf');
  const [selectedDate, change] = useState(null),
    [section, pick] = useState(''),
    [view, tab] = useState('');
  const { data: ctx, error } = useLoad('context', {}, revision);
  if (!ctx)
    return (
      <main className="page-content container">
        <Wait error={error} />
        {error && (
          <button className="btn btn-secondary" onClick={() => bump(revision + 1)}>
            Retry
          </button>
        )}
      </main>
    );
  const student = ctx.role === 'student',
    head = ['admin', 'hod'].includes(ctx.role);
  const term =
    ctx.terms.find((t) => t.id === id) ||
    ctx.terms.find((t) => t.starts <= today() && t.ends >= today()) ||
    ctx.terms[0];
  const date = selectedDate ?? (term ? [term.starts, today(), term.ends].sort()[1] : today());
  const sections = ctx.classes
    .filter((c) => c.batch === term?.batch)
    .map((c) => c.section)
    .sort();
  const current = head ? section : ctx.section;
  const active = view || (head ? 'Analytics' : 'Daily register');
  const refresh = (msg, newId) => {
    notify(msg);
    if (newId) {
      choose(newId);
      change(null);
      pick('');
    }
    bump(revision + 1);
  };
  const open = (s) => {
    pick(s.section);
    change(s.day);
    tab('Daily register');
    notify('');
    window.scrollTo(0, 0);
  };
  const props = { ctx, term, head, section: current, refresh, date, revision, open };
  return (
    <main className="page-content">
      <div className="container attendance">
        <header>
          <div>
            <small>SIET · CSE / {dateText(today())}</small>
            <h1>
              <CalendarCheck />
              {student ? 'Attendance Percentage' : head ? 'Attendance Management' : 'Attendance'}
            </h1>
          </div>
          {!student && (
            <div className="att-pills">
              {[
                head ? 'Analytics' : 'Daily register',
                head ? 'Daily register' : 'Analytics',
                ...(ctx.role === 'admin' ? ['Policy & calendar'] : []),
              ].map((v) => (
                <button
                  key={v}
                  className={'btn ' + (active === v ? 'btn-primary' : 'btn-secondary')}
                  onClick={() => {
                    tab(v);
                    notify('');
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
        </header>
        {message && (
          <div role="status" className="att-tag present">
            {message}
          </div>
        )}
        {term ? (
          <div className="card att-line">
            <Select
              label="Academic year · Semester · Batch"
              value={term.id}
              options={ctx.terms.map((t) => [t.id, t.year + ' · Sem ' + t.semester + ' · ' + t.batch])}
              onChange={(v) => {
                choose(v);
                change(null);
                pick('');
                notify('');
              }}
            />
            <span>
              {dateText(term.starts)} – {dateText(term.ends)}
            </span>
            {head ? (
              <Select
                label="Class / Section"
                empty="All sections"
                options={sections}
                value={section}
                onChange={pick}
              />
            ) : (
              <b>{ctx.section}</b>
            )}
            {!student && (
              <label>
                Attendance date
                <input
                  type="date"
                  value={date}
                  min={term.starts}
                  max={term.ends < today() ? term.ends : today()}
                  onChange={(e) => {
                    change(e.target.value);
                    notify('');
                  }}
                />
              </label>
            )}
          </div>
        ) : (
          <p className="card">No attendance semester has been configured for this batch.</p>
        )}
        {ctx.role === 'admin' && (!term || active === 'Policy & calendar') && <Policy {...props} />}
        {term &&
          (student ? (
            <History term={term} student={user.id} revision={revision} />
          ) : active === 'Analytics' ? (
            <Overview
              key={term.id + current}
              {...props}
              exportOptions={{ report, setReport, format, setFormat }}
            />
          ) : active === 'Daily register' ? (
            current && date ? (
              <Register key={term.id + current + date} {...props} />
            ) : (
              <p className="card">Select a class and date to review attendance.</p>
            )
          ) : null)}
      </div>
    </main>
  );
}
