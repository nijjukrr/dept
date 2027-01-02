import KnowledgeSettings from './KnowledgeSettings';
import { useEffect, useState, useRef } from 'react';
import { BookOpen, ArrowUpRight, Bookmark, Library, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './knowledge.css';

async function api(op, data = {}, stream, progress) {
  if (sessionStorage.getItem('SIET_demo_role'))
    throw Error(
      'The private library uses authenticated portal records. Demo accounts cannot open college documents.'
    );
  const response = await fetch((import.meta.env.VITE_API_BASE_URL || '/api') + '/knowledge/' + op, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Authorization: 'Bearer ' + localStorage.getItem('SIET_token'),
    },
    body: JSON.stringify(data),
    redirect: 'error',
  });
  if (!response.ok)
    throw Error(
      (await response.json().catch(() => ({}))).error || 'Could not complete this request.'
    );
  if (!stream) return response.json();
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '',
    answer = '',
    final;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (rest + value).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      const item = JSON.parse(line);
      if (item.error) throw Error(item.error);
      if (item.status) progress?.(item.status);
      else if (item.text) {
        answer += item.text;
        stream(answer);
      } else final = item;
    }
  }
  if (!final) throw Error('Response interrupted. Check history before retrying.');
  return final;
}
async function upload(form, progress, ocr) {
  const values = Object.fromEntries(new FormData(form));
  const file = values.file;
  if (!file.size || file.size > 8388608) throw Error('Choose a document up to 8 MB.');
  const extension = file.name.split('.').pop().toLowerCase();
  const format = ['docx', 'md', 'markdown', 'txt', 'html', 'htm'].includes(extension)
    ? extension
    : null;
  const pages = format
    ? undefined
    : await (
        await import('./readPages')
      ).readPages(file, progress, new AbortController().signal, ocr);
  const content = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error('Unable to read file.'));
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(file);
  });
  delete values.file;
  progress('Saving draft…');
  const doc = await api('upload', { ...values, pages, format, mime: file.type, content });
  progress('Indexing pages on the local server…');
  await api('index', { id: doc.id });
}
function DocumentForm({ ocr, replace, run, refresh, change }) {
  return (
    <form
      className="ka-panel ka-fields"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        run(async (progress) => {
          try {
            await upload(form, progress, ocr);
            form.reset();
            change('Library');
          } finally {
            await refresh();
          }
        }, 'Indexed as a draft. Review and publish from Library.');
      }}
    >
      <h2>{replace ? 'Replace ' + replace.title : 'Upload academic material'}</h2>
      {replace ? (
        <>
          <input type="hidden" name="id" value={replace.id} />
          <p>Replacing creates a new draft and withdraws the published copy.</p>
        </>
      ) : (
        <>
          {Object.entries({
            title: 'Document title',
            subject: 'Subject',
            semester: 'Semester',
            unit: 'Unit',
            year: 'Academic year',
            description: 'Description',
          }).map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                required={name !== 'description'}
                type={name === 'semester' ? 'number' : 'text'}
                min={1}
                max={12}
                maxLength={140}
              />
            </label>
          ))}
          <label>
            Document type
            <select name="kind">
              {[
                'Syllabus',
                'Lecture notes',
                'Reference',
                'Lab manual',
                'Question paper',
                'Circular',
                'Other',
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Audience
            <select name="scope">
              <option value="department">Department</option>
              <option value="faculty">Faculty only</option>
              <option value="private">Only me</option>
            </select>
          </label>
        </>
      )}
      <label className="ka-wide">
        PDF, JPEG, PNG, DOCX, HTML, Markdown or TXT · 8 MB · 60 pages or sections
        <input
          required
          type="file"
          name="file"
          accept="application/pdf,image/png,image/jpeg,.docx,.html,.htm,.md,.markdown,.txt"
        />
      </label>
      <button className="btn btn-primary">Save draft and index</button>
    </form>
  );
}
export default function Knowledge() {
  const { user } = useAuth();
  const [info, setInfo] = useState({ documents: [] }),
    [history, setHistory] = useState([]),
    [tab, change] = useState('Ask');
  const [status, tell] = useState('Opening library…'),
    [error, warn] = useState(''),
    [busy, wait] = useState(false);
  const [subject, choose] = useState(''),
    [doc, focus] = useState(''),
    [question, type] = useState(''),
    [session, setSession] = useState('');
  const [hits, results] = useState(null),
    [draft, replace] = useState(null),
    [metrics, measure] = useState(null),
    [partial, stream] = useState('');
  const [models, setModels] = useState(null),
    [summary, setSummary] = useState(null),
    [unit, setUnit] = useState('');
  const retry = useRef(null);
  function inspect(host) {
    run(async () => setModels(await api('models', { host })));
  }
  function saveSettings(op, data) {
    run(async () => {
      await api(op, data);
      await refresh();
      setModels(await api('models'));
    }, 'Department settings updated.');
  }
  function sessionAction(op) {
    if (op === 'delete' && !window.confirm('Delete this conversation and its saved answers?'))
      return;
    run(
      async () => {
        const data = await api(op, { session });
        if (op === 'export') {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
          );
          a.download = 'college-conversation.json';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        } else if (op === 'delete') {
          reset();
          await refresh();
        } else setSummary(await api('summary', { session }));
      },
      op === 'reset' ? 'Conversation memory cleared. Past messages are still in History.' : ''
    );
  }
  const { documents, staff, admin } = info;
  const published = documents.filter((d) => d.state === 'published' && d.status === 'ready');
  const subjects = [...new Set(published.map((d) => d.subject))];
  const selected = subject || subjects[0] || '';
  async function refresh() {
    const [lib, msg] = await Promise.all([api('library'), api('history')]);
    setInfo(lib);
    setHistory(msg);
  }
  async function run(fn, success = '') {
    retry.current = () => run(fn, success);
    warn('');
    wait(true);
    tell('Working…');
    try {
      await fn(tell);
      tell(success);
    } catch (e) {
      warn(e.message);
      tell('');
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    run(refresh);
  }, []);
  function reset() {
    setSession('');
    setSummary(null);
    setUnit('');
    results(null);
    stream('');
    type('');
  }
  function go(t) {
    change(t);
    replace(null);
    results(null);
    if (t === 'Settings') {
      setModels(null);
      inspect();
    } else if (t === 'Insights') run(async () => measure(await api('metrics')));
    else run(refresh);
  }
  function update(op, data) {
    run(async () => {
      await api(op, data);
      await refresh();
    }, 'Updated.');
  }
  function source(d, page = 1, download = false) {
    run(async () => {
      const { mime, content, sections } = await api('source', {
        id: d.doc || d.id,
        version: d.version,
      });
      const url = URL.createObjectURL(
        sections && !download
          ? new Blob([sections[page - 1] || sections[0]], { type: 'text/plain;charset=utf-8' })
          : new Blob([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))], {
              type: sections ? 'application/octet-stream' : mime,
            })
      );
      const a = document.createElement('a');
      a.href = url + '#page=' + page;
      if (download)
        a.download =
          'course-material.' +
          (sections
            ? mime.startsWith('application/')
              ? 'docx'
              : mime === 'text/markdown'
                ? 'md'
                : mime === 'text/html'
                  ? 'html.txt'
                  : 'txt'
            : mime.split('/')[1]);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    });
  }
  function citations(list) {
    return list.map((c, i) => (
      <details key={i}>
        <summary>
          [{i + 1}] {c.title} · {c.subject} · {c.section ? 'Section' : 'p.'} {c.page}
        </summary>
        <p>
          {c.heading} · v{c.version}
        </p>
        <blockquote>{c.excerpt}</blockquote>
        <button onClick={() => source(c, c.page)}>
          Open {c.section ? 'section' : 'page'} {c.page} <ArrowUpRight size={14} />
        </button>
        <button onClick={() => source(c, c.page, true)}>Download original</button>
      </details>
    ));
  }
  function message(m) {
    return (
      <article className="ka-panel" key={m.id}>
        <strong>{m.question}</strong>
        {m.diagnostics?.status && (
          <p>
            <strong>{m.diagnostics.status}</strong> ·{' '}
            {m.diagnostics.route === 'clarify'
              ? 'Name the topic or document you mean.'
              : m.diagnostics.status === 'Verification failed'
                ? 'The local verifier did not finish. Try again.'
                : m.diagnostics.status === 'Verified'
                  ? 'The verifier matched the answer to the cited passages.'
                  : m.diagnostics.status === 'Partially supported'
                    ? 'The sources answer only part of your question.'
                    : m.diagnostics.status === 'Unsupported'
                      ? 'No reliable evidence found.'
                      : 'Quoted from the selected materials.'}
          </p>
        )}
        {m.diagnostics?.steps?.length > 1 &&
          m.diagnostics.steps.map((step, i) => (
            <small key={i}>
              Part {i + 1} · {step.unit && step.unit + ' · '}
              {step.status} {step.citations.map((n) => '[' + n + ']').join(' ')}{' '}
            </small>
          ))}
        <p className="ka-quote">{m.answer}</p>
        {citations(m.citations)}
        <div className="ka-actions">
          <button aria-pressed={m.saved} onClick={() => update('save', { id: m.id })}>
            {m.saved ? 'Saved' : 'Save answer'}
          </button>
          {['Helpful', 'Unhelpful', 'Report'].map((v) => (
            <button
              key={v}
              aria-pressed={m.vote === v}
              onClick={() => update('vote', { id: m.id, vote: v })}
            >
              {v}
            </button>
          ))}
          {tab !== 'Ask' && (
            <button
              onClick={() => {
                reset();
                choose(m.subject);
                focus('');
                setSession(m.session);
                run(async () => setSummary(await api('summary', { session: m.session })));
                change('Ask');
              }}
            >
              Continue chat
            </button>
          )}
        </div>
      </article>
    );
  }
  const messages = history.filter(
    (m) => tab === 'History' || (tab === 'Saved' ? m.saved : m.session === session)
  );
  return (
    <main className="container ka">
      <header>
        <BookOpen size={32} />
        <div>
          <small>{info.dept || 'INCEPTRON'} · ACADEMIC LIBRARY</small>
          <h1>College Knowledge Assistant</h1>
        </div>
      </header>
      <fieldset disabled={busy}>
        <nav aria-label="Knowledge workspace">
          {[
            'Ask',
            'Library',
            'History',
            'Saved',
            ...(staff ? ['Upload', 'Processing', 'Insights'] : []),
            ...(admin ? ['Settings'] : []),
          ].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => go(t)}>
              {t}
            </button>
          ))}
        </nav>
        <div role="status">{status}</div>
        {error && (
          <div role="alert">
            {error} <button onClick={() => retry.current?.()}>Retry</button>
          </div>
        )}
        {tab === 'Ask' && (
          <>
            <p>
              Answers quote published pages. Department faculty can review student questions and
              reports. Leave personal details out.
            </p>
            <form
              className="ka-panel"
              onSubmit={(e) => {
                e.preventDefault();
                const search = e.nativeEvent.submitter?.value === 'search';
                run(async () => {
                  results(null);
                  stream('');
                  const data = { question, subject: selected, doc, unit, session };
                  if (search) {
                    results(await api('search', data));
                    return;
                  }
                  const m = await api('ask', data, stream, tell);
                  setSession(m.session);
                  setSummary(await api('summary', { session: m.session }));
                  type('');
                  stream('');
                  await refresh();
                });
              }}
            >
              <div className="ka-fields">
                <label>
                  Subject
                  <select
                    value={selected}
                    onChange={(e) => {
                      choose(e.target.value);
                      focus('');
                      reset();
                    }}
                  >
                    {subjects.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Source
                  <select
                    value={doc}
                    onChange={(e) => {
                      focus(e.target.value);
                      reset();
                    }}
                  >
                    <option value="">All published documents</option>
                    {published
                      .filter((d) => d.subject === selected)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Unit
                  <select
                    value={unit}
                    onChange={(e) => {
                      reset();
                      setUnit(e.target.value);
                    }}
                  >
                    <option value="">All units</option>
                    {[
                      ...new Set(
                        published
                          .filter((d) => d.subject === selected && (!doc || d.id === doc))
                          .map((d) => d.unit)
                      ),
                    ].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </label>
              </div>
              {!subjects.length && !busy && <p>No published materials available.</p>}
              <label>
                {session ? 'Follow-up question' : 'Your question'}
                <textarea
                  rows="3"
                  required
                  maxLength={600}
                  value={question}
                  onChange={(e) => type(e.target.value)}
                  placeholder="What does the syllabus say about…?"
                />
              </label>
              <div className="ka-actions">
                <button disabled={!selected} className="btn btn-primary">
                  <Send size={16} /> Ask
                </button>
                <button disabled={!selected} value="search">
                  Search documents
                </button>
                <button type="button" onClick={reset}>
                  New chat
                </button>
              </div>
            </form>
            {session && (
              <section className="ka-panel">
                <h2>{summary?.title || 'Conversation'}</h2>
                {summary?.summary && <p>Conversation summary · {summary.summary}</p>}
                <div className="ka-actions">
                  <button onClick={() => sessionAction('reset')}>Clear memory</button>
                  <button onClick={() => sessionAction('export')}>Export chat</button>
                  <button onClick={() => sessionAction('delete')}>Delete chat</button>
                </div>
              </section>
            )}
            {hits && (
              <section className="ka-panel">
                {hits.length ? citations(hits) : 'No matching pages.'}
              </section>
            )}
            {partial && <p className="ka-panel">{partial}</p>}
          </>
        )}
        {['Ask', 'History', 'Saved'].includes(tab) && messages.map(message)}
        {['History', 'Saved'].includes(tab) && !messages.length && <p>No answers here yet.</p>}
        {['Library', 'Processing', 'Saved'].includes(tab) && (
          <section>
            <h2>
              <Library size={19} />{' '}
              {tab === 'Saved' ? 'Bookmarks' : tab === 'Processing' ? 'Index status' : 'Documents'}
            </h2>
            {!documents.length && <p>No materials available.</p>}
            {documents
              .filter((d) => tab !== 'Saved' || d.bookmarked)
              .map((d) => (
                <article key={d.id} className="ka-panel">
                  <small>
                    {d.subject} · Semester {d.semester} · {d.unit} · {d.kind} · {d.academic_year}
                  </small>
                  <h3>{d.title}</h3>
                  <p>{d.description}</p>
                  <small>
                    {d.faculty} · v{d.version} · {d.scope} · {d.state} · {d.status}
                  </small>
                  <div className="ka-actions">
                    <button onClick={() => source(d)}>Open original</button>
                    <button aria-pressed={d.bookmarked} onClick={() => update('bookmark', d)}>
                      <Bookmark size={14} /> Bookmark
                    </button>
                    {d.state === 'published' && (
                      <button
                        onClick={() => {
                          reset();
                          choose(d.subject);
                          focus(d.id);
                          change('Ask');
                        }}
                      >
                        Ask about this
                      </button>
                    )}
                    {staff && (admin || d.owner_id === user.id) && (
                      <>
                        <button
                          onClick={() => {
                            if (
                              window.confirm(
                                'Rebuild this index with current settings? Search will pause for this document and changed passages can invalidate saved answers.'
                              )
                            )
                              update('index', d);
                          }}
                        >
                          Rebuild index
                        </button>
                        <button
                          onClick={() => {
                            replace(d);
                            change('Upload');
                          }}
                        >
                          Replace
                        </button>
                        {d.state === 'archived' ? (
                          <>
                            <button onClick={() => update('state', { id: d.id, state: 'draft' })}>
                              Restore draft
                            </button>
                            <button
                              onClick={() => {
                                if (
                                  window.confirm(
                                    'Permanently remove this document and all versions?'
                                  )
                                )
                                  update('remove', d);
                              }}
                            >
                              Remove
                            </button>
                          </>
                        ) : (
                          <>
                            {d.state === 'draft' && (
                              <button
                                disabled={d.status !== 'ready'}
                                onClick={() => update('state', { id: d.id, state: 'published' })}
                              >
                                Publish
                              </button>
                            )}
                            <button
                              onClick={() => update('state', { id: d.id, state: 'archived' })}
                            >
                              Archive
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </article>
              ))}
          </section>
        )}
        {tab === 'Upload' && (
          <DocumentForm ocr={info.config.ocr} {...{ replace: draft, run, refresh, change }} />
        )}
        {tab === 'Insights' && metrics && (
          <section className="ka-panel">
            <h2>Question trends</h2>
            {metrics.questions.map((q) => (
              <p key={q.question}>
                {q.question} · {q.frequency} asked · {q.unsupported} unsupported · {q.reports}{' '}
                reported
              </p>
            ))}
            <h2>Retrieval diagnostics</h2>
            {metrics.routes.map((r) => (
              <p key={r.route}>
                {r.route} · {r.total} requests · {r.ms} ms average
              </p>
            ))}
            <h2>Local comparisons</h2>
            <p>
              Each run uses the same 30 fictional questions. Open a run for citation, ranking and
              timing details.
            </p>
            {metrics.comparisons.map((r) => (
              <details key={r.label}>
                <summary>
                  {r.label} · {r.correct}/30 exact · {r.ms} ms average
                </summary>
                <p>
                  {r.generation} · {r.model} · {r.reranker}
                </p>
                <p>
                  {r.abstained}/7 unsupported cases declined · {r.unsupported} total abstentions ·{' '}
                  {r.cited} relevant citations · {r.grounded} grounded answers · {r.failures}{' '}
                  failures
                </p>
                <p>
                  Precision {r.precision} · Recall {r.recall} · Context overlap {r.context} ·{' '}
                  {r.judged
                    ? r.verification + '/' + r.judged + ' verification decisions correct'
                    : 'Verification not measured'}
                </p>
                <p>
                  First model token {r.firstMs ?? '—'} ms · Peak Node memory {r.peakNodeMB} MB
                </p>
              </details>
            ))}
            <h2>Automated evaluation</h2>
            <p>
              30 fictional questions, including 7 without an answer. Correct means that the cited
              pages match the answer key exactly. No manual grading.
            </p>
            {!metrics.results.length && 'No recorded runs.'}
            {metrics.results.map((r, i) => (
              <article key={i} className="ka-panel">
                <strong>
                  {r.model} · {r.rerank ? 'Reranked' : 'Hybrid'} · {r.ai ? 'Qwen' : 'Excerpts'}
                </strong>
                <p>
                  {r.correct}/30 correct · {r.ms} ms average · {r.failures} failures
                </p>
                <p>
                  {r.relevant}/23 retrieved all sources in the first three results · {r.unsupported}{' '}
                  abstentions · {r.cited} answers with relevant citations · {r.grounded} verbatim
                  answers
                </p>
              </article>
            ))}
          </section>
        )}
        {tab === 'Settings' && admin && models && (
          <KnowledgeSettings
            key={JSON.stringify(info.config)}
            config={info.config}
            models={models}
            save={saveSettings}
            inspect={inspect}
          />
        )}
      </fieldset>
    </main>
  );
}
