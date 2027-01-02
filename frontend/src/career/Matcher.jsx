import { useRef, useState } from 'react';
import { BookOpen, Maximize2, RefreshCw } from 'lucide-react';
import { parseMaster, toTemplate } from './studioModel';
import { desktop, desktopMode } from './matcherSession';

const pages = {
  dashboard: 'Dashboard',
  'resume-wizard': 'Build from scratch',
  tailor: 'Tailor',
  queue: 'Background queue',
  tracker: 'Tracker',
  settings: 'Settings',
};

export default function Matcher({ data, app, request, run, demo, version }) {
  const [resume, choose] = useState(
    version ||
      app?.resume_id ||
      data.resumes.find((r) => r.is_default)?.id ||
      data.resumes[0]?.id ||
      ''
  );
  const [job, setJob] = useState(app?.id || '');
  const [pending, wait] = useState('');
  const [opened, show] = useState(false);
  const [error, warn] = useState('');
  const [items, setItems] = useState([]);
  const [choice, select] = useState('');
  const [name, rename] = useState('');
  const [pair, pairWith] = useState('');
  const frame = useRef(null);
  const form = useRef(null);
  const cloud = demo && desktopMode === 'fictional-cloud';
  const selected = data.applications.find((a) => a.id === job)?.job;

  async function act(action, page) {
    wait(opened ? 'Updating workspace…' : 'Starting your private editor…');
    warn('');
    try {
      if (action === 'list') {
        const result = await desktop('list');
        setItems(result.items);
        select(result.items[0]?.id || '');
        if (!result.items.length) warn('Save a resume in the editor before importing a PDF.');
        return;
      }
      if (action === 'pairing') {
        pairWith(JSON.stringify(await desktop(action), null, 2));
        setTimeout(() => pairWith(''), 60000);
        return;
      }
      if (
        opened &&
        !window.confirm('Open another editor page? Save any changes in the current page first.')
      )
        return;
      const payload = { page };
      if (action === 'import' || action === 'queue') {
        const { extracted } = await request('preview', { resume_id: resume });
        payload.master = {
          name: data.resumes.find((r) => r.id === resume).name,
          original: extracted,
          data: toTemplate(parseMaster(extracted)),
        };
        if (action === 'queue') {
          payload.job = {
            company: selected.company,
            title: selected.title,
            description: selected.description,
          };
        }
      }
      const { url, ticket } = await desktop(action, payload);
      if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw Error('Unexpected editor address.');
      form.current.action = url + '/enter';
      form.current.elements.ticket.value = ticket;
      form.current.submit();
      form.current.reset();
      show(true);
    } catch (e) {
      warn(e.message);
    } finally {
      wait('');
    }
  }

  return (
    <section className="cr-stack">
      <div className="card cr-stack">
        <div className="between">
          <div>
            <h2>
              <BookOpen size={20} /> Resume Matcher
            </h2>
            <p>
              Use the full editor for rich text, page fitting, interview prep, outreach and custom
              prompts.
            </p>
          </div>
          <button
            className="btn btn-primary"
            disabled={!!pending}
            onClick={() => act('launch', 'dashboard')}
          >
            Open full editor
          </button>
        </div>
        <div className="cr-actions">
          {Object.entries(pages)
            .slice(1)
            .map(([page, label]) => (
              <button
                className="btn btn-secondary btn-sm"
                key={page}
                disabled={!!pending}
                onClick={() => act('launch', page)}
              >
                {label}
              </button>
            ))}
        </div>
        <p>
          {cloud
            ? 'External providers are enabled for fictional samples. A configured provider can receive text. Never use real data.'
            : 'Local mode uses Ollama or a paired agent. Choose UI language and writing prompts under Settings.'}{' '}
          Editor copies and queued work are stored on this PC. Keep the desktop service running for
          background jobs.
        </p>
        {data.resumes.length > 0 && (
          <>
            <div className="cr-fields">
              <label>
                Portal master
                <select value={resume} onChange={(e) => choose(e.target.value)}>
                  {data.resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Saved job for background tailoring
                <select value={job} onChange={(e) => setJob(e.target.value)}>
                  <option value="">Choose an application</option>
                  {data.applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.job.title} · {a.job.company}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="cr-actions">
              <button
                className="btn btn-secondary"
                disabled={!resume || !!pending}
                onClick={() => act('import')}
              >
                Edit a private copy
              </button>
              <button
                className="btn btn-primary"
                disabled={!selected || !resume || !!pending}
                onClick={() => act('queue')}
              >
                Queue saved job
              </button>
            </div>
            <small>
              Review the copied sections before tailoring. Reopening the same master retains editor
              changes. Your original and application stage stay intact.
            </small>
          </>
        )}
        <details>
          <summary>Save a finished PDF back to INCEPTRON</summary>
          <div className="cr-stack">
            <p>
              Save changes in the editor, then refresh this list. Only the selected PDF will be
              imported.
            </p>
            <button className="btn btn-secondary" disabled={!!pending} onClick={() => act('list')}>
              <RefreshCw size={15} /> Refresh editor documents
            </button>
            {items.length > 0 && (
              <>
                <div className="cr-fields">
                  <label>
                    Editor document
                    <select value={choice} onChange={(e) => select(e.target.value)}>
                      {items.map((r) => (
                        <option value={r.id} key={r.id}>
                          {r.name}
                          {r.master ? ' · Master' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    New portal version
                    <input
                      value={name}
                      maxLength={60}
                      placeholder="Example · Frontend application"
                      onChange={(e) => rename(e.target.value)}
                    />
                  </label>
                </div>
                <button
                  className="btn btn-primary"
                  disabled={!choice || !name.trim() || !!pending}
                  onClick={() =>
                    run(async (call) => {
                      const { content } = await desktop('pdf', { id: choice });
                      await call('upload', {
                        content,
                        name: name.trim(),
                        filename: 'resume-matcher.pdf',
                        mime: 'application/pdf',
                        target: '',
                      });
                      rename('');
                      return 'Saved a separate PDF version in Resumes.';
                    })
                  }
                >
                  Import PDF as version
                </button>
              </>
            )}
          </div>
        </details>
        <details>
          <summary>Pair an MCP client</summary>
          <p>
            Pairing gives the client read, write, export and delete access to this local editor
            until it closes. Only use a trusted, offline client with private files. Keep the
            one-time code secret.
          </p>
          <button className="btn btn-secondary" disabled={!!pending} onClick={() => act('pairing')}>
            Create 60-second pairing code
          </button>
          {pair && (
            <textarea
              readOnly
              rows={9}
              value={pair}
              aria-label="One-time MCP server configuration"
            />
          )}
        </details>
        {pending && <p role="status">{pending}</p>}
        {error && (
          <p role="alert" className="cr-message">
            {error}
          </p>
        )}
      </div>
      <form hidden method="post" ref={form} target="private-matcher">
        <input name="ticket" type="hidden" />
      </form>
      <div className="cr-stack" hidden={!opened} style={{ display: opened ? 'grid' : 'none' }}>
        <div className="between">
          <small>
            Resume Matcher · 1.4 ·{' '}
            <a href="https://github.com/srbhr/Resume-Matcher" target="_blank" rel="noreferrer">
              Apache 2.0
            </a>
          </small>
          <button className="btn btn-ghost" onClick={() => frame.current.requestFullscreen()}>
            <Maximize2 size={16} /> Full screen
          </button>
        </div>
        <iframe
          name="private-matcher"
          title="Private Resume Matcher"
          ref={frame}
          allowFullScreen
          onLoad={() => {
            if (opened) frame.current.scrollIntoView({ block: 'start' });
          }}
          style={{
            width: '100%',
            height: '84vh',
            border: '1px solid var(--border)',
            borderRadius: 12,
            scrollMarginTop: 80,
          }}
        />
      </div>
    </section>
  );
}
