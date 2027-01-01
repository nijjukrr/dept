import { useEffect, useRef, useState } from 'react';
import { Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { loadGoogle, mailSuggestions, readInbox, scope } from './mail.mjs';
import { Link } from 'react-router-dom';
import { detail } from './Reports';

export default function GmailUpdates({
  data,
  run,
  demo,
  clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID,
}) {
  const apps = data.applications;
  const [ready, setReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, say] = useState('');
  const [messages, setMessages] = useState([]);
  const [ignored, setIgnored] = useState([]);
  const [subject, setSubject] = useState('');
  const [from, setFrom] = useState('');
  const session = useRef({});
  const suggestions = mailSuggestions(messages, apps).filter((s) => !ignored.includes(s.id));

  useEffect(() => {
    const state = {};
    session.current = state;
    return () => {
      state.closed = true;
      state.pending?.abort();
      clearInterval(state.poll);
      clearTimeout(state.expiry);
      state.token = null;
    };
  }, []);

  function disconnect(expired = false) {
    const state = session.current;
    state.pending?.abort();
    clearInterval(state.poll);
    clearTimeout(state.expiry);
    const token = state.token;
    state.token = null;
    setMessages([]);
    setIgnored([]);
    setConnected(false);
    setBusy(false);
    say(
      expired ? 'Gmail session expired. Reconnect to check again.' : 'Disconnected. Suggestions cleared.',
    );
    if (token && !expired)
      window.google.accounts.oauth2.revoke(token, (response) => {
        if (!response.successful && !state.closed)
          say(
            'Local session cleared. Check access in your Google account to finish revoking permission.',
          );
      });
  }

  async function refresh() {
    const state = session.current;
    if (!state.token || state.pending || state.closed) return;
    const controller = new AbortController();
    state.pending = controller;
    setBusy(true);
    say('Checking recent inbox headers…');
    try {
      const rows = await readInbox(
        state.token,
        AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
      );
      if (controller.signal.aborted) return;
      setMessages(rows);
      say('Checked ' + rows.length + ' recent messages at ' + new Date().toLocaleTimeString() + '.');
    } catch (e) {
      if (!controller.signal.aborted) {
        if (e.message.startsWith('Session expired')) disconnect(true);
        else say(e.message || 'Could not refresh Gmail.');
      }
    } finally {
      if (state.pending === controller) {
        state.pending = null;
        if (!state.closed) setBusy(false);
      }
    }
  }

  async function connect() {
    if (demo || !clientId) return;
    const state = session.current;
    setBusy(true);
    say('');
    function fail() {
      if (state.closed) return;
      setBusy(false);
      say('Gmail was not connected. Allow header access or check an email manually.');
    }
    try {
      if (!ready) {
        await loadGoogle();
        if (!state.closed) {
          setReady(true);
          setBusy(false);
        }
        return;
      }
      const oauth = window.google.accounts.oauth2;
      oauth
        .initTokenClient({
          client_id: clientId,
          scope,
          include_granted_scopes: false,
          error_callback: fail,
          callback: (result) => {
            if (state.closed) return;
            if (!result.access_token || !oauth.hasGrantedAllScopes(result, scope)) return fail();
            state.token = result.access_token;
            setConnected(true);
            setIgnored([]);
            state.expiry = setTimeout(
              () => disconnect(true),
              Math.max(1, Number(result.expires_in || 3600) - 30) * 1000,
            );
            state.poll = setInterval(() => {
              if (!document.hidden) refresh();
            }, 300000);
            refresh();
          },
        })
        .requestAccessToken();
    } catch {
      fail();
    }
  }

  function propose(title, sender) {
    setMessages([
      { id: crypto.randomUUID(), time: Date.now(), subject: title.trim(), from: sender.trim() },
    ]);
    setFrom('');
    setSubject('');
    say('Checked one subject. Only clear matches to open applications appear here.');
  }
  const sample = apps.find((a) => !['Rejected', 'Offer', 'Withdrawn'].includes(a.status));
  return (
    <div className="cr-grid">
      <section className="card cr-stack">
        <div>
          <h2>
            <Mail size={20} />
            Gmail updates
          </h2>
          <p>
            Review application receipts, assessments, interview invitations, offers and rejections. Only
            you can change a saved status.
          </p>
        </div>
        {!apps.length && <Link to="/career?view=new">Save your first application to match messages</Link>}
        {demo ? (
          <div>
            <p>Demo uses fictional messages. No mailbox is connected.</p>
            {sample && (
              <div className="cr-actions">
                <button
                  className="btn btn-secondary"
                  onClick={() =>
                    propose(
                      (sample.status === 'Interview' ? 'Job offer' : 'Interview invitation') +
                        ' · ' +
                        sample.job.title +
                        ' · ' +
                        sample.job.company,
                      'Hiring team <jobs@example.test>',
                    )
                  }
                >
                  Try sample email
                </button>
              </div>
            )}
          </div>
        ) : clientId ? (
          <div>
            <p>
              Optional access to Gmail metadata. We check the sender, subject and date of the 25 newest
              inbox messages every five minutes while this view is open. Headers stay in memory on this
              device. Leaving this view stops checks. Disconnect to revoke access.
            </p>
            <div className="cr-actions">
              {connected ? (
                <>
                  <button className="btn btn-secondary" disabled={busy} onClick={refresh}>
                    <RefreshCw size={16} />
                    Check now
                  </button>
                  <button className="btn btn-ghost" onClick={() => disconnect()}>
                    Disconnect Gmail
                  </button>
                </>
              ) : (
                <button className="btn btn-primary" disabled={busy} onClick={connect}>
                  {ready ? 'Connect Gmail' : 'Load Google sign-in'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <p>Google sign-in is not configured here. You can still check a subject below.</p>
        )}
        {!connected && (
          <form
            className="cr-stack cr-item"
            onSubmit={(e) => {
              e.preventDefault();
              propose(subject, from);
            }}
          >
            <h3>Check an email manually</h3>
            <label>
              Sender or company (optional)
              <input value={from} maxLength={200} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              Email subject
              <input
                required
                maxLength={500}
                placeholder="Interview invitation at Example Studio"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <button className="btn btn-secondary" disabled={!subject.trim()}>
              Check subject
            </button>
          </form>
        )}
        {note && <p role="status">{note}</p>}
      </section>
      <section className="card cr-stack">
        <div>
          <h2>
            <ShieldCheck size={20} />
            Review suggestions
          </h2>
          <p>Check the original email before confirming. Subject lines can be misleading.</p>
        </div>
        {!suggestions.length && (
          <p>
            No matching updates. Include the company name and, for multiple applications, the job title.
            You can also update the status in <Link to="/career?view=applications">Applications</Link>.
          </p>
        )}
        {suggestions.map(({ id, app, subject, from, stage, time }) => (
          <article className="cr-item" key={id}>
            <Link to={detail(app.id)}>
              {app.job.company} · {app.job.title}
            </Link>
            <h3>{subject}</h3>
            <p>
              {from} · {new Date(time).toLocaleDateString('en-IN')}
            </p>
            <span className="cr-pill">
              {app.status} → {stage}
            </span>
            <div className="cr-actions">
              <button
                className="btn btn-primary"
                onClick={() =>
                  run(async (call) => {
                    await call('status', { app_id: app.id, status: stage });
                    setIgnored((old) => [...old, id]);
                    return 'Application updated to ' + stage + '.';
                  })
                }
              >
                Confirm {stage}
              </button>
              <button className="btn btn-ghost" onClick={() => setIgnored((old) => [...old, id])}>
                Dismiss
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
