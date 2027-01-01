import './studio.css';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Trash2 } from 'lucide-react';
import { statuses } from '../../../backend/career/service.mjs';
import { detail, dayLabel } from './Reports';
import { TEMPLATE_OPTIONS } from './upstream/lib/types/template-settings';
import { DEFAULT_SECTION_META } from './upstream/lib/utils/section-helpers';
import { unsupported } from './localWriter';

export function Board({ data, run }) {
  function move(id, status) {
    const app = data.applications.find((a) => a.id === id);
    if (
      !app ||
      status === app.status ||
      !window.confirm('Move ' + app.job.title + ' at ' + app.job.company + ' to ' + status + '?')
    )
      return;
    run(async (call) => {
      await call('status', { app_id: id, status, confirmed: true });
      return 'Application moved to ' + status + '.';
    });
  }
  return (
    <section className="cr-stack">
      <h2>Application board</h2>
      <p>Drag a card or choose a stage. Only you update the outcome.</p>
      <div className="rm-board">
        {statuses.map((status) => {
          const rows = data.applications.filter((a) => a.status === status);
          return (
            <section
              key={status}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => move(e.dataTransfer.getData('application/x-job'), status)}
            >
              <div className="between">
                <strong>{status}</strong>
                <span>{rows.length}</span>
              </div>
              {rows.map((a) => (
                <article
                  key={a.id}
                  className="card"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('application/x-job', a.id)}
                >
                  <Link to={detail(a.id)}>{a.job.title}</Link>
                  <p>{a.job.company}</p>
                  <small>{dayLabel(a.job.deadline)}</small>
                  <select
                    aria-label={'Stage for ' + a.job.company}
                    value={status}
                    onChange={(e) => move(a.id, e.target.value)}
                  >
                    {statuses.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <Link to={'/career?view=studio&id=' + a.id}>Tailor resume</Link>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </section>
  );
}

export function SectionEditor({ sections, update }) {
  const move = (from, to) => {
    if (from < 1 || to < 1 || to >= sections.length) return;
    const copy = sections.slice();
    copy.splice(to, 0, ...copy.splice(from, 1));
    update(copy);
  };
  function set(i, patch) {
    update(sections.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  }
  return (
    <div className="rm-stack">
      <small>
        Contact starts with your name. Separate entries with a blank line. Use Title | Organization | Dates on
        the first line of each entry, then one bullet per line.
      </small>
      {sections.map(({ id, title, text, hidden }, i) => (
        <article
          key={id}
          className="rm-block"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            move(Number(e.dataTransfer.getData('application/x-section')), i);
          }}
        >
          <div className="cr-actions">
            {i > 0 && (
              <span
                aria-label="Drag section"
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/x-section', String(i))}
              >
                <GripVertical size={16} />
              </span>
            )}
            {i === 0 ? (
              <strong>Contact</strong>
            ) : (
              <input
                aria-label={'Heading ' + i}
                value={title}
                maxLength={70}
                onChange={(e) => set(i, { title: e.target.value })}
              />
            )}
            {i > 0 && (
              <>
                <button
                  type="button"
                  aria-label={'Move ' + title + ' up'}
                  disabled={i === 1}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  aria-label={'Move ' + title + ' down'}
                  disabled={i === sections.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  aria-label={(hidden ? 'Show ' : 'Hide ') + title}
                  onClick={() => set(i, { hidden: !hidden })}
                >
                  {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                <button
                  aria-label={'Delete ' + title}
                  onClick={() => {
                    if (!text || window.confirm('Remove ' + title + ' from this draft?'))
                      update(sections.filter((s) => s.id !== id));
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>
          {!hidden && (
            <textarea
              aria-label={title + ' content'}
              value={text}
              rows={Math.min(15, Math.max(3, text.split('\n').length + 1))}
              onChange={(e) => set(i, { text: e.target.value })}
            />
          )}
        </article>
      ))}
      <select
        aria-label="Add section"
        value=""
        onChange={(e) => {
          const def = DEFAULT_SECTION_META.find((s) => s.id === e.target.value);
          update([
            ...sections,
            {
              id: def?.id || 'custom_' + crypto.randomUUID(),
              title: def?.displayName || 'New section',
              text: '',
            },
          ]);
        }}
      >
        <option disabled value="">
          + Add section
        </option>
        {DEFAULT_SECTION_META.filter((d) => !sections.some((s) => s.id === d.id)).map((d) => (
          <option key={d.id} value={d.id}>
            {d.displayName}
          </option>
        ))}
        <option value="custom">Custom section</option>
      </select>
    </div>
  );
}

export function Appearance({ style, update, photo, setPhoto }) {
  const [error, setError] = useState('');
  return (
    <div className="rm-stack">
      <label>
        Template
        <select value={style.template} onChange={(e) => update({ template: e.target.value })}>
          {TEMPLATE_OPTIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <small>{TEMPLATE_OPTIONS.find((t) => t.id === style.template)?.description}</small>
      <div className="cr-fields">
        {[
          ['heading', 'Heading font', ['serif', 'sans-serif', 'mono']],
          ['font', 'Body font', ['sans-serif', 'serif', 'mono']],
          ['paper', 'Paper', ['A4', 'Letter']],
          ['accent', 'Accent', ['blue', 'green', 'orange', 'red']],
        ].map(([key, label, values]) => (
          <label key={key}>
            {label}
            <select value={style[key] || values[0]} onChange={(e) => update({ [key]: e.target.value })}>
              {values.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {Object.entries({
        base: 'Type size',
        line: 'Line height',
        gap: 'Section spacing',
        margin: 'Margins (px)',
      }).map(([key, label]) => (
        <label key={key}>
          {label} · {style[key]}
          <input
            type="range"
            min={key === 'margin' ? 20 : 1}
            max={key === 'margin' ? 80 : 5}
            value={style[key]}
            onChange={(e) => update({ [key]: Number(e.target.value) })}
          />
        </label>
      ))}
      {['compact', 'icons'].map((key) => (
        <label key={key}>
          <input type="checkbox" checked={style[key]} onChange={(e) => update({ [key]: e.target.checked })} />{' '}
          {key === 'compact' ? 'Compact spacing' : 'Contact icons'}
        </label>
      ))}
      <label>
        Portrait (optional, PNG or JPEG up to 120 KB)
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            if (!['image/png', 'image/jpeg'].includes(f.type) || f.size > 120000) {
              setError('Choose a PNG or JPEG up to 120 KB.');
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              setPhoto(reader.result);
              setError('');
            };
            reader.readAsDataURL(f);
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {photo && (
        <label>
          Photo position
          <select value={style.side || 'right'} onChange={(e) => update({ side: e.target.value })}>
            <option>right</option>
            <option>left</option>
          </select>
        </label>
      )}
      {photo && (
        <button className="btn btn-secondary" onClick={() => setPhoto('')}>
          Remove portrait
        </button>
      )}
    </div>
  );
}

export function Review({ changes, decide }) {
  return (
    <div className="rm-stack">
      <p>
        Review each suggestion against the source. Unverified terms and changed numbers block acceptance. You
        can always edit the original yourself.
      </p>
      {!changes.length && <p>No suggestions yet. Choose a target job and tailor the resume.</p>}
      {changes.map((c, i) => {
        const flags = unsupported(c.original_value, c.new_value);
        return (
          <div className="rm-block" key={c.key}>
            <small>
              {c.id} · {c.state}
            </small>
            <del>{c.original_value}</del>
            <ins>{c.new_value}</ins>
            {!!flags.length && <p>Verify against source — {flags.join(', ')}</p>}
            {c.state === 'pending' && (
              <div className="cr-actions">
                <button
                  className="btn btn-primary"
                  disabled={!!flags.length}
                  onClick={() => decide(i, 'accepted')}
                >
                  Accept
                </button>
                <button className="btn btn-secondary" onClick={() => decide(i, 'rejected')}>
                  Reject
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
