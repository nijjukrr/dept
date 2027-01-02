import { segmentTextByKeywords } from './upstream/lib/utils/keyword-matcher';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileDown, Sparkles, Save } from 'lucide-react';
import StudioPreview from './StudioPreview';
import { Appearance, SectionEditor, Review } from './StudioControls';
import { defaults, diagnose, parseMaster, resumeText } from './studioModel';
import { verifyLetter, models, initialSettings, tailor, writeMaterial } from './localWriter';
import './studio.css';
import { desktopMode } from './matcherSession';

const fresh = (sections) => ({
  sections,
  style: defaults,
  changes: [],
  letter: '',
  prep: '',
  photo: '',
  approved: false,
});
const message = (e) => e.response?.data?.error || e.message;
const button = 'btn btn-secondary';
const title = (a) => a.job.title + ' · ' + a.job.company;
function WritingSettings({ initial, save, execute }) {
  const [value, set] = useState(initial);
  const [available, setAvailable] = useState([]);
  return (
    <details className="rm-block">
      <summary>Writing settings · {initial.model}</summary>
      <div className="rm-stack">
        <p>
          Use a local, offline model on your device. Only select a server you trust. No API key or cloud
          provider is required.
        </p>
        <div className="cr-fields">
          <label>
            Local provider
            <select
              value={value.provider}
              onChange={(e) => {
                setAvailable([]);
                set({ ...value, provider: e.target.value, model: '' });
              }}
            >
              <option value="ollama">Ollama · 11434</option>
              <option value="studio">LM Studio · 1234</option>
              <option value="llama">llama.cpp · 8080</option>
            </select>
          </label>
          <label>
            Installed model
            <input
              list="rm-models"
              value={value.model}
              onChange={(e) => set({ ...value, model: e.target.value })}
            />
          </label>
          <datalist id="rm-models">
            {available.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </datalist>
          {Object.entries({
            tone: ['Professional', 'Warm', 'Concise'],
            language: [
              'English',
              'Spanish',
              'French',
              'Italian',
              'German',
              'Portuguese',
              'Chinese',
              'Korean',
              'Arabic',
              'Japanese',
              'Hindi',
              'Tamil',
            ],
          }).map(([k, values]) => (
            <label key={k}>
              {k === 'tone' ? 'Voice' : 'Writing language'}
              <select value={value[k]} onChange={(e) => set({ ...value, [k]: e.target.value })}>
                {values.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Pause between jobs (seconds)
            <input
              type="number"
              min="0"
              max="60"
              value={value.pause}
              onChange={(e) => set({ ...value, pause: Number(e.target.value) })}
            />
          </label>
        </div>
        <label>
          Tailoring preferences
          <textarea
            rows={2}
            maxLength={400}
            placeholder="For example, lead with results and keep bullets under 20 words."
            value={value.tailorStyle || ''}
            onChange={(e) => set({ ...value, tailorStyle: e.target.value })}
          />
        </label>
        <label>
          Cover letter preferences
          <textarea
            rows={2}
            maxLength={400}
            placeholder="For example, open with my dashboard project and keep the tone direct."
            value={value.letterStyle || ''}
            onChange={(e) => set({ ...value, letterStyle: e.target.value })}
          />
        </label>
        <div className="cr-actions">
          <button
            className={button}
            onClick={() =>
              execute(async (signal) => {
                const list = await models(value.provider, signal);
                if (!list.length) throw Error('No local models found.');
                setAvailable(list);
                set({ ...value, model: list.includes(value.model) ? value.model : list[0] });
                return 'Available models — ' + list.join(', ');
              })
            }
          >
            Check connection
          </button>
          <button className="btn btn-primary" onClick={() => save(value)}>
            Save settings
          </button>
        </div>
      </div>
    </details>
  );
}
function Check({ sections, job, inspect, report }) {
  const stats = diagnose(sections, job);
  return (
    <div className="rm-stack">
      <h3>
        {stats.score}% · {job ? 'ATS estimate' : 'Structure check'}
      </h3>
      <small>Weighted text checks only. These do not predict employer decisions.</small>
      {stats.checks.map(([name, , score]) => (
        <div className="between" key={name}>
          <span>{name}</span>
          <progress value={score} max="100" />
          <strong>{Math.round(score)}%</strong>
        </div>
      ))}
      <p>Matched terms · {stats.matched.join(', ') || 'None'}</p>
      {job && (
        <details>
          <summary>Highlight shared terms</summary>
          {[
            ['Job description', job.description],
            ['Edited resume', resumeText(sections)],
          ].map(([name, content]) => (
            <section key={name}>
              <strong>{name}</strong>
              <p style={{ whiteSpace: 'pre-wrap' }}>
                {segmentTextByKeywords(content, stats.matched).map(({ text, isMatch }, i) =>
                  isMatch ? <mark key={i}>{text}</mark> : text,
                )}
              </p>
            </section>
          ))}
        </details>
      )}
      <p>Review gaps · {stats.gaps.slice(0, 30).join(', ') || 'None detected'}</p>
      <p>
        {stats.missing.length ? 'Check sections — ' + stats.missing.join(', ') : 'Core sections found.'}{' '}
        {stats.long} lines over 35 words.
      </p>
      {!/@/.test(resumeText(sections)) && <p>Check your email address.</p>}
      <button className={button} onClick={inspect}>
        Check PDF readability
      </button>
      {report && (
        <>
          <strong>{report.coverage}% of words recovered</strong>
          {!!report.missing.length && <p>Check these words — {report.missing.slice(0, 15).join(' ')}</p>}
          <details>
            <summary>Extracted reading order</summary>
            <pre className="cr-preview">{report.text}</pre>
          </details>
        </>
      )}
    </div>
  );
}

export default function Studio({ data, app, version, request, run }) {
  const [master, setMaster] = useState(
    () =>
      data.resumes.find((r) => r.id === version)?.id ||
      data.resumes.find((r) => r.is_default)?.id ||
      data.resumes[0]?.id,
  );
  const [jobId, setJobId] = useState(app?.id || data.applications[0]?.id || '');
  const [source, setSource] = useState([]);
  const [draft, setDraft] = useState(null);
  const [rev, setRev] = useState(0);
  const [prefs, setPrefs] = useState({ document: initialSettings, revision: 0 });
  const [tab, setTab] = useState('Edit');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [name, setName] = useState('');
  const [selected, select] = useState([]);
  const ctrl = useRef(null),
    preview = useRef(null);
  const target = data.applications.find((a) => a.id === jobId);
  const job = target?.job;
  const slot = { resume_id: master, app_id: jobId || null };
  useEffect(() => {
    if (!master) return;
    let alive = true;
    Promise.all([
      request('preview', { resume_id: master }),
      request('studio', { resume_id: master, app_id: jobId || null }),
      request('studio'),
    ])
      .then(([r, s, p]) => {
        if (!alive) return;
        const sections = parseMaster(r.extracted);
        setSource(sections);
        setDraft(s.document || fresh(sections));
        setRev(s.revision);
        if (p.document) {
          setPrefs(p);
          const queue = p.document.queue;
          if (queue?.master === master)
            select(queue.jobs.filter((id) => data.applications.some((a) => a.id === id)));
        }
        if (s.document?.changes?.some((c) => c.state === 'pending')) setTab('Review');
      })
      .catch((e) => {
        if (alive) setError(message(e));
      });
    return () => {
      alive = false;
      ctrl.current?.abort();
    };
  }, [master, jobId, request, data.applications]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  if (!master)
    return (
      <section className="card cr-stack">
        <h2>Start with a master resume</h2>
        <p>Upload a text PDF, DOCX or TXT. Your original stays intact.</p>
        <Link className="btn btn-primary" to="/career?view=resumes">
          Choose a resume
        </Link>
      </section>
    );
  function switchTo(set, id) {
    if (dirty && !window.confirm('Discard unsaved edits and switch?')) return;
    select([]);
    setDraft(null);
    set(id);
    setTab('Edit');
    setDirty(false);
    setError('');
    setNotice('');
    setReport(null);
    setName('');
  }
  function change(patch) {
    setDraft((d) => ({ ...d, ...patch, approved: false }));
    setDirty(true);
    setReport(null);
    setNotice('');
  }
  async function execute(fn, label = 'Working…') {
    if (busy) return;
    setError('');
    setBusy(label);
    setNotice('');
    const controller = new AbortController();
    ctrl.current = controller;
    const timer = setTimeout(() => controller.abort(), /queue|Writing/.test(label) ? 1800000 : 240000);
    try {
      setNotice((await fn(controller.signal)) || '');
    } catch (e) {
      setError(controller.signal.aborted ? 'Stopped. Completed drafts are still saved.' : message(e));
    } finally {
      clearTimeout(timer);
      setBusy('');
    }
  }
  async function save(document = draft) {
    const result = await request('studioSave', { ...slot, revision: rev, document });
    setDraft(document);
    setRev(result.revision);
    setDirty(false);
  }
  function decide(i, state) {
    const c = draft.changes[i];
    const sections = draft.sections.map((s) => {
      if (s.id !== c.id || state !== 'accepted') return s;
      if (c.index === -1) return { ...s, text: c.new_value };
      const lines = s.text.split('\n');
      lines[c.index] = c.new_value;
      return { ...s, text: lines.join('\n') };
    });
    change({ sections, changes: draft.changes.map((v, j) => (i === j ? { ...v, state } : v)) });
  }
  function generate(mode) {
    if (!job) return;
    const rewrite = mode === 'rewrite';
    if (
      ((rewrite && (dirty || rev)) || draft[mode]) &&
      !window.confirm(
        rewrite
          ? 'Restart this job draft from the original master? Current edits will be replaced.'
          : 'Replace the current text?',
      )
    )
      return;
    execute(
      async (signal) => {
        const next = rewrite
          ? {
              ...fresh(source),
              style: draft.style,
              photo: draft.photo,
              changes: await tailor(source, job, prefs.document, signal),
            }
          : {
              ...draft,
              approved: false,
              [mode]: await writeMaterial(mode, draft.sections, job, prefs.document, signal),
            };
        signal.throwIfAborted();
        await save(next);
        setTab(rewrite ? 'Review' : mode === 'letter' ? 'Letter' : 'Interview');
        setReport(null);
        return 'Local draft saved. Review the facts before using it.';
      },
      'Writing with ' + prefs.document.model + '…',
    );
  }
  function batch() {
    execute(async (signal) => {
      const log = [];
      const saved = await request('studioSave', {
        revision: prefs.revision,
        document: { ...prefs.document, queue: { master, jobs: selected } },
      });
      setPrefs(saved);
      for (const id of selected) {
        const a = data.applications.find((a) => a.id === id);
        signal.throwIfAborted();
        setBusy('Tailoring queue · ' + (log.length + 1) + ' of ' + selected.length);
        const pair = { resume_id: master, app_id: id };
        try {
          const existing = await request('studio', pair);
          if (existing.revision) {
            log.push(a.job.company + ' (kept existing draft)');
            continue;
          }
          const changes = await tailor(source, a.job, prefs.document, signal);
          signal.throwIfAborted();
          const document = { ...fresh(source), style: draft.style, changes };
          await request('studioSave', { ...pair, revision: 0, document });
          if (id === jobId) {
            setDraft(document);
            setRev(1);
            setTab('Review');
          }
          log.push(a.job.company + ' (ready)');
        } catch (e) {
          signal.throwIfAborted();
          log.push(a.job.company + ' (' + message(e) + ')');
        }
        if (prefs.document.pause && id !== selected.at(-1))
          await new Promise((resolve) => {
            const t = setTimeout(resolve, prefs.document.pause * 1000);
            signal.addEventListener(
              'abort',
              () => {
                clearTimeout(t);
                resolve();
              },
              { once: true },
            );
          });
      }
      const next = { ...saved.document };
      delete next.queue;
      setPrefs(await request('studioSave', { revision: saved.revision, document: next }));
      select([]);
      return log.join(' · ');
    }, 'Starting queue…');
  }
  const letter = tab === 'Letter';
  const waiting = draft?.changes.some((c) => c.state === 'pending');
  const text = draft && resumeText(draft.sections);
  const letterFlags = draft?.letter ? verifyLetter(draft.letter, draft.sections, job) : [];
  return (
    <section className="rm-workspace cr-stack">
      <div className="between">
        <div>
          <h2>Resume studio</h2>
          {desktopMode && (
            <Link to={'/career?view=matcher&version=' + master + (jobId ? '&id=' + jobId : '')}>
              Open master in Resume Matcher
            </Link>
          )}
          <small>
            Private workspace ·{' '}
            {dirty
              ? 'Unsaved edits'
              : draft?.approved
                ? 'Approved version'
                : rev
                  ? 'Saved draft'
                  : 'Original master'}
          </small>
        </div>
        {busy && (
          <div className="cr-actions">
            <span role="status">{busy}</span>
            <button className={button} onClick={() => ctrl.current?.abort()}>
              Stop generation
            </button>
          </div>
        )}
      </div>
      {error && (
        <p className="cr-message" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="cr-message" role="status">
          {notice}
        </p>
      )}
      <fieldset disabled={!!busy} className="cr-body rm-stack">
        <div className="rm-toolbar card">
          <label>
            Master resume
            <select value={master} onChange={(e) => switchTo(setMaster, e.target.value)}>
              {data.resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Target job
            <select value={jobId} onChange={(e) => switchTo(setJobId, e.target.value)}>
              <option value="">General resume</option>
              {data.applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {title(a)}
                </option>
              ))}
            </select>
          </label>
          <button disabled={!job || !draft} className="btn btn-primary" onClick={() => generate('rewrite')}>
            <Sparkles size={16} />
            {draft?.changes.length ? 'Regenerate from master' : 'Tailor from master'}
          </button>
          <button
            className={button}
            disabled={!draft}
            onClick={() =>
              execute(async () => {
                await save();
                return 'Draft saved.';
              })
            }
          >
            <Save size={15} />
            Save draft
          </button>
        </div>
        {!data.applications.length && (
          <Link to="/career?view=new">Add a job to tailor your resume and prepare for interviews</Link>
        )}
        {draft && (
          <>
            <div className="rm-layout">
              <div className="card rm-stack">
                <div className="rm-tabs">
                  {['Edit', 'Review', 'Design', 'ATS', 'Letter', 'Interview'].map((t) => (
                    <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
                      {t}
                      {t === 'Review' && waiting
                        ? ' · ' + draft.changes.filter((c) => c.state === 'pending').length
                        : ''}
                    </button>
                  ))}
                </div>
                {tab === 'Edit' && (
                  <SectionEditor
                    sections={draft.sections}
                    update={(sections) => change({ sections, changes: [] })}
                  />
                )}
                {tab === 'Review' && <Review changes={draft.changes} decide={decide} />}
                {tab === 'Design' && (
                  <Appearance
                    style={draft.style}
                    update={(patch) => change({ style: { ...draft.style, ...patch } })}
                    photo={draft.photo}
                    setPhoto={(photo) => change({ photo })}
                  />
                )}
                {tab === 'ATS' && (
                  <Check
                    sections={draft.sections}
                    job={job}
                    report={report}
                    inspect={() =>
                      execute(async () => {
                        const pdf = await preview.current.pdf();
                        const { inspectPdf } = await import('./studioPdf');
                        setReport(await inspectPdf(pdf, text));
                      })
                    }
                  />
                )}
                {(letter || tab === 'Interview') && (
                  <div className="rm-stack">
                    <h3>{letter ? 'Cover letter' : 'Interview preparation'}</h3>
                    <p>
                      {job
                        ? 'Uses your edited resume and selected job. Check every claim against the master.'
                        : 'Select a job to generate suggestions.'}
                    </p>
                    <button
                      className="btn btn-primary"
                      disabled={!job || waiting}
                      onClick={() => generate(letter ? 'letter' : 'prep')}
                    >
                      {letter ? 'Generate cover letter' : 'Prepare interview'}
                    </button>
                    {waiting && <small>Finish reviewing changes first.</small>}
                    <textarea
                      rows={16}
                      aria-label={letter ? 'Cover letter' : 'Practice notes'}
                      value={letter ? draft.letter : draft.prep}
                      onChange={(e) => change({ [letter ? 'letter' : 'prep']: e.target.value })}
                    />
                    <button
                      className={button}
                      onClick={() =>
                        execute(async () => {
                          await navigator.clipboard.writeText(letter ? draft.letter : draft.prep);
                          return 'Copied.';
                        })
                      }
                    >
                      Copy text
                    </button>
                  </div>
                )}
                <button
                  className={button}
                  onClick={() => {
                    if (
                      window.confirm(
                        'Discard suggestions, letter and notes and restore the original master in this draft?',
                      )
                    ) {
                      change(fresh(source));
                      setTab('Edit');
                    }
                  }}
                >
                  Reset draft to master
                </button>
                <details>
                  <summary>Original master · read only</summary>
                  <pre className="cr-preview">{resumeText(source)}</pre>
                </details>
                <WritingSettings
                  key={prefs.revision}
                  initial={prefs.document}
                  execute={execute}
                  save={(value) =>
                    execute(async () => {
                      setPrefs(await request('studioSave', { revision: prefs.revision, document: value }));
                      return 'Private settings saved.';
                    })
                  }
                />
                <details className="rm-block">
                  <summary>Tailor for multiple jobs · {selected.length}/20</summary>
                  <div className="rm-stack">
                    <small>
                      Keep Studio open. To resume an interrupted queue, return to the same master and start
                      again. Completed drafts are skipped.
                    </small>
                    {data.applications.map((a) => (
                      <label key={a.id}>
                        <input
                          type="checkbox"
                          checked={selected.includes(a.id)}
                          disabled={selected.length >= 20 && !selected.includes(a.id)}
                          onChange={(e) =>
                            select(
                              e.target.checked ? [...selected, a.id] : selected.filter((id) => id !== a.id),
                            )
                          }
                        />
                        {title(a)}
                      </label>
                    ))}
                    <button className={button} disabled={!selected.length || dirty} onClick={batch}>
                      Start queue
                    </button>
                  </div>
                </details>
              </div>
              <div className="rm-output rm-stack">
                <div className="cr-actions">
                  <button
                    className="btn btn-primary"
                    disabled={waiting || letterFlags.length > 0 || !text.trim() || draft.approved}
                    onClick={() =>
                      execute(async () => {
                        if (
                          !window.confirm(
                            'Have you checked the resume and any letter against the original? Approve this draft?',
                          )
                        )
                          return;
                        await save({ ...draft, approved: true });
                        return 'Approved and saved. The original is unchanged.';
                      })
                    }
                  >
                    {draft.approved ? 'Approved' : 'Approve draft'}
                  </button>
                  <button
                    className={button}
                    disabled={!draft.approved || (letter && !draft.letter.trim())}
                    onClick={() =>
                      execute(async () => {
                        const doc = await preview.current.pdf();
                        doc.save(letter ? 'cover-letter.pdf' : 'optimized-resume.pdf');
                      })
                    }
                  >
                    <FileDown size={16} />
                    {letter ? 'Download letter PDF' : 'Download resume PDF'}
                  </button>
                  <button
                    className={button}
                    disabled={!draft.approved}
                    onClick={() => preview.current.print()}
                  >
                    Print / Save PDF
                  </button>
                </div>
                {!!letterFlags.length && (
                  <p className="cr-message">
                    Review the letter before approval. These claims need evidence or a correction —{' '}
                    {letterFlags.join(', ')}.
                  </p>
                )}
                {waiting && <small>Accept or reject the suggestions in Review to enable approval.</small>}
                {draft.approved && !letter && (
                  <div className="cr-actions">
                    <input
                      placeholder="New version name"
                      aria-label="New version name"
                      maxLength={60}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <button
                      className={button}
                      disabled={!name.trim()}
                      onClick={() =>
                        run(async (call) => {
                          const doc = await preview.current.pdf();
                          const { id } = await call('upload', {
                            name,
                            filename: 'optimized.pdf',
                            mime: 'application/pdf',
                            target: job?.title?.slice(0, 100) || '',
                            content: doc.output('datauristring').split(',')[1],
                          });
                          setName('');
                          if (
                            job &&
                            window.confirm(
                              'Version saved. Link the new PDF to ' +
                                job.company +
                                ' without changing the application stage?',
                            )
                          ) {
                            await call('save', { job, app_id: jobId, resume_id: id });
                          }
                          return 'Optimized PDF saved as a separate resume version.';
                        })
                      }
                    >
                      Save as version
                    </button>
                  </div>
                )}
                <StudioPreview
                  ref={preview}
                  sections={draft.sections}
                  style={draft.style}
                  letter={letter ? draft.letter : null}
                  photo={draft.photo}
                />
              </div>
            </div>
          </>
        )}
      </fieldset>
      <small>
        Templates and matching tools from{' '}
        <a href="https://github.com/srbhr/Resume-Matcher" rel="noreferrer" target="_blank">
          Resume Matcher
        </a>{' '}
        ·{' '}
        <a href={new URL('./upstream/LICENSE', import.meta.url).href} download="Resume-Matcher-LICENSE.txt">
          Apache 2.0
        </a>
      </small>
    </section>
  );
}
