import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import client from '../api/client';
import { Reports, Gaps, detail, dayLabel, pct } from './Reports';
import { Editor, Details, Resumes } from './Editor';
import GmailUpdates from './GmailUpdates';
import './career.css';

const request = async (op, payload = {}) => (await client.post('/career/' + op, payload)).data;
const message = (error) => error.response?.data?.error || error.message || 'Please try again.';
function Applications({ data }) {
  const [filter, setFilter] = useState('');
  const rows = data.applications.filter((a) =>
    [a.job.company, a.job.title, a.status].join(' ').toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <section className="card cr-stack">
      <label>
        Search applications
        <input
          type="search"
          placeholder="Company, role or status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {rows.length ? (
        <div className="cr-scroll" tabIndex={0} role="region" aria-label="Applications">
          <table>
            <thead>
              <tr>
                {['Company & role', 'Status', 'Deadline', 'Resume', 'ATS estimate'].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link to={detail(a.id)}>
                      {a.job.company} · {a.job.title}
                    </Link>
                  </td>
                  <td>
                    <span className="cr-pill">{a.status}</span>
                  </td>
                  <td>{dayLabel(a.job.deadline)}</td>
                  <td>{data.resumes.find((r) => r.id === a.resume_id)?.name}</td>
                  <td>{pct(a.analysis?.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{filter ? 'No matching applications.' : 'No applications saved yet.'}</p>
      )}
    </section>
  );
}

export default function Career() {
  const { user } = useAuth();
  const staff = user.role !== 'student';
  const demo = !!sessionStorage.getItem('SIET_demo_role');
  const [params] = useSearchParams();
  const go = useNavigate();
  const view = staff ? 'overview' : params.get('view') || 'overview';
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const alert = useRef(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const op = staff ? 'placement' : 'list';
  useEffect(() => {
    let current = true;
    request(op)
      .then((next) => {
        if (current) setData(next);
      })
      .catch((e) => {
        if (current) setError(message(e));
      });
    return () => {
      current = false;
    };
  }, [op, retry]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  const app = data?.applications?.find((a) => a.id === params.get('id'));
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      let refresh = false;
      const text = await fn((action, payload) => {
        if (!['analyze', 'file'].includes(action)) refresh = true;
        return request(action, payload);
      });
      if (refresh) setData(await request(op));
      setNotice(text || '');
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const props = { data, demo, run, app, go };
  return (
    <main className="page-content career">
      <div className="container cr-stack">
        <header className="between">
          <div>
            <p className="kicker">{staff ? 'Placement overview' : 'Career workspace'}</p>
            <h1 className="section-title">
              {staff ? 'Placement analytics' : 'Career Application Tracker'}
            </h1>
          </div>
          {!staff && view !== 'new' && (
            <Link
              className="btn btn-primary"
              onClick={() => {
                setNotice('');
                setError('');
              }}
              to="/career?view=new"
            >
              <Plus size={16} />
              Add application
            </Link>
          )}
        </header>
        {staff && (
          <p>
            Aggregate results for{' '}
            {user.role === 'admin' || user.is_hod ? 'the department' : 'your assigned class and batch'}.
            Resumes and interview notes are private.
          </p>
        )}
        {demo && (
          <p className="cr-demo">
            Demo · Use fictional documents only. Data stays in this browser tab and clears when you close
            it.
          </p>
        )}
        {!staff && (
          <nav className="tab-bar" aria-label="Career workspace">
            {Object.entries({
              overview: 'Dashboard',
              applications: 'Applications',
              resumes: 'Resumes',
              gmail: 'Gmail updates',
              gaps: 'Skill gaps',
            }).map(([key, label]) => {
              const active = (['details', 'edit', 'new'].includes(view) ? 'applications' : view) === key;
              return (
                <Link
                  key={key}
                  className={'tab-item' + (active ? ' active' : '')}
                  aria-current={active ? 'page' : undefined}
                  to={'/career?view=' + key}
                  onClick={() => {
                    setNotice('');
                    setError('');
                  }}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        )}
        {(busy || (!data && !error)) && <p role="status">Loading career records…</p>}
        {error && (
          <div role="alert" className="cr-message" tabIndex={-1} ref={alert}>
            {error}{' '}
            {!data && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setError('');
                  setRetry((n) => n + 1);
                }}
              >
                Retry
              </button>
            )}
          </div>
        )}
        {notice && (
          <p role="status" className="cr-message">
            {notice}
          </p>
        )}
        {data && (
          <fieldset disabled={busy} className="cr-body" aria-label="Career records">
            {view === 'overview' ? (
              <Reports data={data} staff={staff} />
            ) : view === 'applications' ? (
              <Applications data={data} />
            ) : view === 'resumes' ? (
              <Resumes {...props} />
            ) : view === 'gmail' ? (
              <GmailUpdates {...props} />
            ) : view === 'gaps' ? (
              <Gaps stats={data.stats} />
            ) : view === 'new' || (view === 'edit' && app) ? (
              <Editor key={view} {...props} />
            ) : view === 'details' && app ? (
              <Details key={app.id} {...props} />
            ) : (
              <p>Application unavailable.</p>
            )}
          </fieldset>
        )}
      </div>
    </main>
  );
}
