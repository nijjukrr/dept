import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ScanText, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import client from '../api/client';
import { Reports, Gaps, detail, dayLabel, pct } from './Reports';
import { Editor, Details, Resumes } from './Editor';
import Evaluate from './Evaluate';
import { sources } from '../../../backend/career/service.mjs';
import './career.css';
import { desktopMode } from './matcherSession';

const Matcher = lazy(() => import('./Matcher'));
const Studio = lazy(() => import('./Studio'));
const Board = lazy(() => import('./StudioControls').then((m) => ({ default: m.Board })));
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
                {['Company & role', 'Status', 'Deadline', 'Resume', 'Compatibility'].map((c) => (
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
  return (
    <CareerWorkspace
      key={String(user.id) + '-' + user.role + '-' + (sessionStorage.getItem('SIET_demo_role') || 'college')}
      user={user}
    />
  );
}
function CareerWorkspace({ user }) {
  const staff = user.role !== 'student';
  const demo = !!sessionStorage.getItem('SIET_demo_role');
  const [params] = useSearchParams();
  const go = useNavigate();
  const dialog = useRef(null);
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
  const op = 'list';
  useEffect(() => {
    if (staff) return;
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
  }, [op, retry, staff]);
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
        if (!['analyze', 'file', 'preview'].includes(action)) refresh = true;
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
  const props = { data, demo, run, app, go, source: params.get('source') };
  if (staff)
    return (
      <main className="page-content career">
        <div className="container card">
          <h1>Private student workspace</h1>
          <p>Only the student who owns these records can open them.</p>
          <Link to="/">Return home</Link>
        </div>
      </main>
    );
  return (
    <main className="page-content career">
      <div className="container cr-stack">
        <header className="between cr-heading">
          <div>
            <p className="kicker">Student workspace</p>
            <h1 className="section-title">Personal Career Assistant</h1>
            <h2>Career Application Tracker</h2>
          </div>
          {view !== 'new' && (
            <div className="cr-actions">
              <Link
                className="btn btn-secondary"
                onClick={() => {
                  setNotice('');
                  setError('');
                }}
                to="/career?view=new"
              >
                <Plus size={16} />
                Add application
              </Link>
              <button className="btn btn-primary" onClick={() => dialog.current.showModal()}>
                <ScanText size={17} />
                Smart Job Import
              </button>
            </div>
          )}
        </header>
        <dialog className="cr-dialog" aria-labelledby="choose-source" ref={dialog}>
          <div className="between">
            <h2 id="choose-source">Where did you find this job?</h2>
            <button className="btn btn-ghost" aria-label="Close" onClick={() => dialog.current.close()}>
              <X size={17} />
            </button>
          </div>
          <p>
            Paste a message, read a document or start with a link. You’ll review the fields before saving.
          </p>
          <div className="cr-sources">
            {sources
              .filter((v) => v !== 'Demo sample')
              .map((v) => (
                <button
                  className="btn btn-secondary"
                  key={v}
                  onClick={() => {
                    dialog.current.close();
                    setNotice('');
                    setError('');
                    go('/career?view=new&source=' + encodeURIComponent(v));
                  }}
                >
                  {v}
                </button>
              ))}
          </div>
        </dialog>
        {demo && (
          <p className="cr-demo">
            Demo · Use fictional documents only. Portal data clears when you close this tab.
            {desktopMode && ' Full editor copies are stored separately on this PC.'}
          </p>
        )}
        {!staff && (
          <nav className="tab-bar" aria-label="Career workspace">
            {Object.entries({
              overview: 'Dashboard',
              applications: 'Applications',
              resumes: 'Resumes',
              studio: 'Resume studio',
              ...(desktopMode ? { matcher: 'Resume Matcher' } : {}),
              board: 'Board',
              evaluate: 'Compare resumes',
              analytics: 'Analytics',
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
            {desktopMode && view === 'matcher' ? (
              <Suspense fallback={<p>Loading Resume Matcher…</p>}>
                <Matcher {...props} version={params.get('version')} request={request} />
              </Suspense>
            ) : view === 'studio' ? (
              <Suspense fallback={<p>Loading studio…</p>}>
                <Studio key={user.id} {...props} version={params.get('version')} request={request} />
              </Suspense>
            ) : view === 'board' ? (
              <Suspense fallback={<p>Loading board…</p>}>
                <Board {...props} />
              </Suspense>
            ) : view === 'overview' ? (
              <Reports data={data} />
            ) : view === 'applications' ? (
              <Applications data={data} />
            ) : view === 'resumes' ? (
              <Resumes {...props} />
            ) : view === 'evaluate' ? (
              <Evaluate {...props} />
            ) : view === 'analytics' ? (
              <Reports data={data} analytics />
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
