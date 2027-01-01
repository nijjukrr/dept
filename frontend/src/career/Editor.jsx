import { useEffect, useRef, useState } from 'react';
import { Activity, Source } from './Activity';
import { extraFields, finalStages } from '../../../backend/career/service.mjs';
import JobImport from './JobImport';
import { Link } from 'react-router-dom';
import { Comparison, Result, dayLabel, detail, pct } from './Reports';
import { compare } from '../../../backend/career/match.mjs';
import { statuses, outcomes, sameJob } from '../../../backend/career/service.mjs';

const samples = [
  [
    'Web portfolio',
    'Ari Aster\nari@example.test\nSummary\nI was responsible for building a React testing dashboard for a class project.\nSkills\nJavaScript, React, HTML, CSS, TypeScript\nProjects\nDashboard | Class project | 2025\nBuilt a responsive React dashboard with accessibility testing and REST APIs.\nEducation\nExample College | Bachelor of Computer Science',
  ],
  [
    'Data portfolio',
    'Ari Aster\nari@example.test\nSummary\nI was responsible for building Python reports using SQL for a class project.\nSkills\nPython SQL PostgreSQL Pandas Git\nExperience\nBuilt Python reports using analytics and SQL.\nProjects\nData science and machine learning project with Python.\nEducation\nBachelor of Computer Science',
  ],
];
export function Upload({ run, demo, onUploaded }) {
  const [sample, setSample] = useState(null);
  return (
    <form
      className="cr-stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        run(async (call) => {
          const file = sample || form.elements.resume.files[0];
          if (!file || !file.size || file.size > 1048576)
            throw Error('Choose a PDF, DOCX or TXT resume up to 1 MB.');
          const content = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = () => reject(Error('Could not read this file.'));
            reader.readAsDataURL(file);
          });
          const { id } = await call('upload', {
            name: form.elements.version.value,
            target: form.elements.targetRole.value,
            filename: file.name,
            mime:
              file.type ||
              (/\.docx$/i.test(file.name)
                ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                : ''),
            content,
          });
          form.reset();
          setSample(null);
          onUploaded?.(id);
          return 'Resume version added.';
        });
      }}
    >
      <label>
        Version name
        <input name="version" placeholder="e.g. Backend internship" required maxLength={60} />
      </label>
      <label>
        Resume file
        <input
          type="file"
          name="resume"
          required={!sample}
          accept=".pdf,.docx,.txt"
          onChange={() => setSample(null)}
        />
      </label>
      <p>Text PDF up to 6 pages, DOCX or UTF-8 TXT · 1 MB maximum. Scans need text extraction first.</p>
      <label>
        Target role (optional)
        <input name="targetRole" maxLength={100} placeholder="e.g. Product engineer" />
      </label>
      {demo && (
        <div className="cr-actions">
          {samples.map(([name, text]) => (
            <button
              type="button"
              key={name}
              className="btn btn-ghost btn-sm"
              onClick={(e) => {
                const { version, resume } = e.currentTarget.form.elements;
                version.value = name;
                resume.value = '';
                setSample(new File([text], name + '.txt', { type: 'text/plain' }));
              }}
            >
              Use {name}
            </button>
          ))}
          {sample && <p>{sample.name} selected</p>}
        </div>
      )}
      <button className="btn btn-primary">Upload version</button>
    </form>
  );
}

export function Resumes({ data, run, demo }) {
  const [preview, show] = useState(null);
  return (
    <div className="cr-grid">
      <section className="card">
        <h2>Add a resume</h2>
        <Upload run={run} demo={demo} />
      </section>
      <section className="card cr-stack">
        <h2>Version history</h2>
        {!data.resumes.length && <p>Your first upload becomes your default resume.</p>}
        {data.resumes.map((r) => {
          const used = [...data.analyses, ...data.applications].some((a) => a.resume_id === r.id);
          function action(op) {
            run(async (call) => {
              if (op === 'preview') {
                const { extracted } = await call('preview', { resume_id: r.id });
                show({ id: r.id, text: extracted });
                return;
              }
              if (op === 'file') {
                const { content } = await call('file', { resume_id: r.id });
                const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
                a.download = r.filename;
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                return;
              }
              await call(op, { resume_id: r.id });
              return op === 'delete' ? 'Unused version deleted.' : 'Default resume updated.';
            });
          }
          return (
            <article className="cr-item" key={r.id}>
              <h3>
                {r.name} {r.is_default && <span className="cr-pill">Default</span>}
              </h3>
              <p>
                <Link to={'/career?view=studio&version=' + r.id}>Open in studio</Link> · {r.filename} ·{' '}
                {dayLabel(r.created_at)} {r.target && ' · ' + r.target}
              </p>
              <div className="cr-actions">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => (preview?.id === r.id ? show(null) : action('preview'))}
                >
                  {preview?.id === r.id ? 'Close preview' : 'Preview text'}
                </button>
                <Link className="btn btn-ghost btn-sm" to={'/career?view=evaluate&version=' + r.id}>
                  Compare jobs
                </Link>
                <button className="btn btn-ghost btn-sm" onClick={() => action('file')}>
                  Download
                </button>
                {!r.is_default && (
                  <button className="btn btn-ghost btn-sm" onClick={() => action('default')}>
                    Make default
                  </button>
                )}
                {used ? (
                  <small>Kept for application history</small>
                ) : (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      if (window.confirm('Permanently delete ' + r.name + '?')) action('delete');
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
              {preview?.id === r.id && <pre className="cr-preview">{preview.text}</pre>}
            </article>
          );
        })}
      </section>
    </div>
  );
}

const fields = [
  ['company', 'Company'],
  ['title', 'Job title'],
  ['description', 'Job description', 'textarea'],
  ['skills', 'Required skills (comma-separated)'],
  ['link', 'Job link', 'url'],
  ['website', 'Company website', 'url'],
  ['location', 'Location'],
  ['employment', 'Employment type'],
  ['salary', 'Salary or package'],
  ['deadline', 'Application deadline', 'date'],
  ['notes', 'Private notes', 'textarea'],
];
function versions(resumes) {
  return resumes.map((r) => (
    <option key={r.id} value={r.id}>
      {r.name}
    </option>
  ));
}
export function Editor({ app, data, run, demo, go, source }) {
  const [origin, setOrigin] = useState(null);
  const [reviewed, confirm] = useState(false);
  const { resumes } = data;
  const [job, setJob] = useState(app?.job || {});
  const [selected, select] = useState(
    app?.resume_id || resumes.find((r) => r.is_default)?.id || resumes[0]?.id || '',
  );
  const [other, setOther] = useState('');
  const [preview, show] = useState(null);
  const [ranking, setRanking] = useState([]);
  function updateJob(next) {
    setJob(next);
    setRanking([]);
    show(null);
  }
  const results = useRef(null);
  useEffect(() => {
    if (preview) results.current?.focus();
  }, [preview]);
  const name = (id) => resumes.find((r) => r.id === id)?.name;
  function submit(e) {
    e.preventDefault();
    const action = e.nativeEvent.submitter?.value;
    run(async (call) => {
      if (action === 'rank') {
        const ranked = [];
        for (let i = 0; i < resumes.length; i += 2) {
          const pair = await call('analyze', {
            job,
            resume_id: resumes[i].id,
            ...(resumes[i + 1] ? { compare_id: resumes[i + 1].id } : {}),
          });
          ranked.push(
            ...pair.results.map(({ resume_id, result }) => ({ id: resume_id, score: result.score })),
          );
        }
        setRanking(ranked.sort((a, b) => b.score - a.score));
        show(null);
        return 'Resume estimates ready. Choose a version before saving.';
      }
      const payload =
        action === 'use-other'
          ? { job, resume_id: other, compare_id: selected }
          : { job, resume_id: selected, ...(other ? { compare_id: other } : {}) };
      if (action !== 'save' && action !== 'use-other') {
        show(await call('analyze', payload));
        return 'Analysis ready. Review the results below.';
      }
      if (origin && !reviewed) throw Error('Review and confirm the extracted information before saving.');
      const result = await call('save', {
        ...payload,
        app_id: app?.id,
        ...(origin ? { origin: { ...origin, confirmed: reviewed } } : {}),
      });
      go(detail(result.id));
      return result.warning ? 'Application saved. ' + result.warning : 'Application saved.';
    });
  }
  return (
    <div className="cr-stack">
      {!app && (
        <JobImport
          initial={source}
          fill={(draft, provenance) => {
            setOrigin(provenance);
            confirm(false);
            updateJob({ ...draft, notes: job.notes || '' });
          }}
        />
      )}
      <div className="cr-grid cr-editor">
        <form id="career-editor" onSubmit={submit} className="card cr-stack">
          <h2>{app ? 'Edit application' : origin ? 'Review job details' : 'New application'}</h2>
          {origin && <Source origin={origin} />}
          {app && <Source origin={app.origin} date={app.created_at} />}
          {origin && (
            <p>
              Blank fields were not detected. Check the original and correct any missing or inaccurate
              details. Only fields marked * are required.
            </p>
          )}
          {demo && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setOrigin({
                  source: 'Demo sample',
                  state: 'Text',
                  original:
                    'Example Studio · Frontend intern\nBuild an accessible React dashboard. Use JavaScript, TypeScript, CSS and REST APIs. Test with Playwright. Work with the design team.',
                });
                confirm(true);
                updateJob({
                  company: 'Example Studio',
                  title: 'Frontend intern',
                  description:
                    'Build an accessible React dashboard. Use JavaScript, TypeScript, CSS and REST APIs. Test with Playwright. Work with the design team.',
                  skills: 'React, TypeScript, Accessibility',
                });
              }}
            >
              Fill sample job
            </button>
          )}
          <div className="cr-fields">
            {fields.map(([key, label, type]) => {
              const required = ['company', 'title', 'description'].includes(key);
              const props = {
                value: job[key] || '',
                placeholder: origin && !job[key] ? 'Not detected' : undefined,
                required,
                onChange: (e) => {
                  updateJob({ ...job, [key]: e.target.value });
                },
              };
              return (
                <label key={key} className={type === 'textarea' || key === 'skills' ? 'wide' : ''}>
                  {label}
                  {required ? ' *' : ''}
                  {type === 'textarea' ? (
                    <textarea {...props} minLength={required ? 20 : 0} rows={required ? 6 : 3} />
                  ) : (
                    <input {...props} type={type || 'text'} />
                  )}
                </label>
              );
            })}
          </div>
          <details className="cr-extra">
            <summary>
              Role, process & contact details · {Object.keys(extraFields).filter((k) => job[k]).length} filled
            </summary>
            <div className="cr-fields">
              {Object.entries(extraFields).map(([key, label]) => {
                const props = {
                  value: job[key] || '',
                  placeholder: origin ? 'Not detected' : 'Optional',
                  onChange: (e) => updateJob({ ...job, [key]: e.target.value }),
                };
                const long = ['preferred', 'process', 'duties', 'contactNotes', 'assessment'].includes(key);
                return (
                  <label key={key} className={long ? 'wide' : ''}>
                    {label}
                    {long ? (
                      <textarea rows={3} {...props} />
                    ) : (
                      <input
                        type={key === 'emailLink' ? 'url' : key === 'email' ? 'email' : 'text'}
                        {...props}
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </details>
          {origin && origin.source !== 'Demo sample' && (
            <label className="cr-check">
              <input type="checkbox" checked={reviewed} onChange={(e) => confirm(e.target.checked)} />I
              reviewed the job details and original text that will be saved.
            </label>
          )}
          <label>
            Selected resume *
            <select
              required
              value={selected}
              onChange={(e) => {
                select(e.target.value);
                setOther('');
                show(null);
              }}
            >
              <option disabled value="">
                Choose a version
              </option>
              {versions(resumes)}
            </select>
          </label>
          {resumes.length > 1 && (
            <div>
              <button className="btn btn-secondary" value="rank">
                Find best resume
              </button>
              {ranking.map((r) => (
                <div className="between cr-item" key={r.id}>
                  <div>
                    <strong>
                      {name(r.id)} · {pct(r.score)}
                    </strong>
                    {r.score > 0 && r.score === ranking[0].score && <p>Closest text match</p>}
                  </div>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={selected === r.id}
                    onClick={() => {
                      select(r.id);
                      setOther('');
                      show(null);
                    }}
                  >
                    {selected === r.id ? 'Selected' : 'Choose ' + name(r.id)}
                  </button>
                </div>
              ))}
            </div>
          )}
          <label>
            Compare against a second version
            <select
              value={other}
              onChange={(e) => {
                setOther(e.target.value);
                show(null);
              }}
            >
              <option value="">No comparison</option>
              {versions(resumes.filter((r) => r.id !== selected))}
            </select>
          </label>
          <div className="cr-actions">
            <button className="btn btn-secondary" disabled={!selected} value="preview">
              Analyze match
            </button>
            <button className="btn btn-primary" disabled={!selected} value="save">
              Save application
            </button>
          </div>
        </form>
        <aside className="cr-stack">
          <section className="card">
            <h2>Resume versions</h2>
            <p>
              Compare two versions on the same posting. Saving keeps both estimates and assigns the selected
              version to this job.
            </p>
            <details open={!resumes.length || undefined}>
              <summary>Upload another version</summary>
              <Upload
                run={run}
                demo={demo}
                onUploaded={(id) => {
                  setRanking([]);
                  if (!selected) select(id);
                  else setOther(id);
                  show(null);
                }}
              />
            </details>
          </section>
          {preview && (
            <div className="cr-stack" ref={results} tabIndex={-1} role="region" aria-label="Match results">
              {preview.comparison && (
                <Comparison change={preview.comparison} from={name(selected)} to={name(other)} />
              )}
              <div className="cr-actions">
                <button className="btn btn-secondary" form="career-editor" value="save">
                  Save with {name(selected)}
                </button>
                {other && (
                  <button className="btn btn-secondary" form="career-editor" value="use-other">
                    Save with {name(other)}
                  </button>
                )}
              </div>
            </div>
          )}
          {preview?.results.map((r) => (
            <Result key={r.resume_id} result={r.result} name={name(r.resume_id)} posting={job.description} />
          ))}
        </aside>
      </div>
    </div>
  );
}

const interviewFields = [
  ['round', 'Round'],
  ['date', 'Interview date', 'date'],
  ['type', 'Interview type'],
  ['result', 'Result', 'select'],
  ['feedback', 'Feedback', 'textarea'],
  ['preparation', 'Preparation notes', 'textarea'],
  ['action', 'Next action'],
  ['followup', 'Follow-up date', 'date'],
];
function Interviews({ app, rounds, run }) {
  const [editing, setEditing] = useState(null);
  return (
    <section className="card cr-stack">
      <h2>Interview rounds</h2>
      {rounds.map((r) => (
        <article className="cr-item" key={r.id}>
          <div className="between">
            <h3>
              {r.details.round} · {dayLabel(r.details.date)}
            </h3>
            <button className="btn btn-ghost btn-sm" onClick={() => setEditing(r)}>
              Edit round
            </button>
          </div>
          {interviewFields.slice(2).map(
            ([key, label]) =>
              r.details[key] && (
                <p key={key}>
                  <strong>{label}</strong> · {r.details[key]}
                </p>
              ),
          )}
        </article>
      ))}
      <form
        key={editing?.id || 'new'}
        className="cr-fields"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const details = Object.fromEntries(new FormData(form));
          run(async (call) => {
            await call('interview', { app_id: app.id, round_id: editing?.id, details });
            setEditing(null);
            form.reset();
            return 'Interview saved.';
          });
        }}
      >
        {interviewFields.map(([key, label, type], i) => {
          const props = { name: key, required: i < 4, defaultValue: editing?.details[key] || '' };
          return (
            <label key={key} className={type === 'textarea' ? 'wide' : ''}>
              {label}
              {i < 4 ? ' *' : ''}
              {type === 'textarea' ? (
                <textarea {...props} />
              ) : type === 'select' ? (
                <select {...props}>
                  {outcomes.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input {...props} type={type || 'text'} />
              )}
            </label>
          );
        })}
        <button className="btn btn-primary">{editing ? 'Update round' : 'Add round'}</button>
        {editing && (
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
            Cancel
          </button>
        )}
      </form>
    </section>
  );
}
export function Details({ data, app, run }) {
  const j = app.job;
  const name = (id) => data.resumes.find((r) => r.id === id)?.name;
  const history = data.analyses.filter((a) => a.app_id === app.id);
  const [status, setStatus] = useState(app.status);
  const [reason, setReason] = useState('');
  const [proof, setProof] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [choice, setChoice] = useState('');
  const alternate = history.find((h) => h.id === choice);
  const same = alternate && sameJob(alternate.snapshot, j);
  return (
    <div className="cr-stack">
      <div className="between">
        <div>
          <p>{j.company}</p>
          <h2>{j.title}</h2>
        </div>
        <Link className="btn btn-secondary" to={'/career?view=studio&id=' + app.id}>
          Tailor resume
        </Link>
        <Link className="btn btn-primary" to={'/career?view=edit&id=' + app.id}>
          Edit & compare
        </Link>
      </div>
      <div className="cr-grid">
        <div className="cr-stack">
          <section className="card cr-stack">
            <h2>Application progress</h2>
            <p>
              {name(app.resume_id)} · Updated {dayLabel(app.updated_at || app.created_at)} · Applied{' '}
              {dayLabel(app.applied_on)}
            </p>
            <Source origin={app.origin} date={app.created_at} />
            <label>
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              {status === 'Applied' ? 'Application date' : 'Outcome date'} (optional)
              <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </label>
            <label>
              Outcome notes
              <textarea
                rows={2}
                maxLength={2000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <label>
              Proof link (optional)
              <input type="url" value={proof} onChange={(e) => setProof(e.target.value)} />
            </label>
            <button
              className="btn btn-secondary"
              disabled={status === app.status}
              onClick={() =>
                run(async (call) => {
                  if (
                    finalStages.includes(status) &&
                    !window.confirm('Confirm ' + status + ' for ' + j.company + '?')
                  )
                    return;
                  await call('status', {
                    app_id: app.id,
                    status,
                    reason,
                    proof,
                    date: eventDate,
                    confirmed: true,
                  });
                  setEventDate('');
                  setReason('');
                  setProof('');
                  return 'Status updated.';
                })
              }
            >
              Update status
            </button>
            <ol className="cr-history">
              {app.events.map((e) => (
                <li key={e.id}>
                  <strong>{e.status}</strong> · {new Date(e.created_at).toLocaleString('en-IN')}
                  {e.details?.date && <p>Effective {dayLabel(e.details.date)}</p>}
                  {e.details?.reason && <p>{e.details.reason}</p>}
                  {e.details?.proof && (
                    <a href={e.details.proof} target="_blank" rel="noreferrer">
                      View proof
                    </a>
                  )}
                </li>
              ))}
            </ol>
            <details>
              <summary>Job description & private notes</summary>
              {[...fields.slice(2), ...Object.entries(extraFields)].map(
                ([key, label, type]) =>
                  j[key] && (
                    <div key={key} className="cr-item">
                      <h3>{label}</h3>
                      {type === 'url' ? (
                        <a href={j[key]} target="_blank" rel="noreferrer">
                          {j[key]}
                        </a>
                      ) : (
                        <p style={{ whiteSpace: 'pre-wrap' }}>{j[key]}</p>
                      )}
                    </div>
                  ),
              )}
            </details>
          </section>
          <Activity app={app} data={data} run={run} />
          <Interviews app={app} run={run} rounds={data.interviews.filter((i) => i.app_id === app.id)} />
        </div>
        <div className="cr-stack">
          <section className="card">
            <h2>Analysis history</h2>
            <label>
              Review a saved analysis
              <select value={choice} onChange={(e) => setChoice(e.target.value)}>
                <option value="">Current selection</option>
                {history.map((x) => (
                  <option value={x.id} key={x.id}>
                    {name(x.resume_id)} · {pct(x.result.score)} ·{' '}
                    {new Date(x.created_at).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </label>
            {alternate && (
              <details>
                <summary>Analyzed posting</summary>
                <p>
                  {alternate.snapshot.title} · {alternate.snapshot.company}
                </p>
                <p>{alternate.snapshot.description}</p>
                <p>{alternate.snapshot.skills}</p>
              </details>
            )}
          </section>
          {app.analysis && same && alternate.resume_id !== app.resume_id && (
            <Comparison
              change={compare(app.analysis, alternate.result)}
              from={name(app.resume_id)}
              to={name(alternate.resume_id)}
            />
          )}
          {alternate || app.analysis ? (
            <Result
              posting={alternate?.snapshot.description || j.description}
              name={name(alternate?.resume_id || app.resume_id)}
              result={alternate?.result || app.analysis}
            />
          ) : (
            <p role="alert">Analysis unavailable. Edit the posting and retry with more specific skills.</p>
          )}
        </div>
      </div>
    </div>
  );
}
