import { useEffect, useRef, useState } from 'react';
import { FileUp, ScanText, ArrowDown } from 'lucide-react';
import { importJob, linkedIn } from './importJob.mjs';

export default function JobImport({ fill }) {
  const [text, setText] = useState('');
  const [message, say] = useState('');
  const [busy, setBusy] = useState(false);
  const task = useRef(null);
  const input = useRef(null);
  useEffect(() => () => task.current?.abort(), []);

  async function work(fn) {
    if (busy) return;
    const owner = new AbortController();
    task.current = owner;
    setBusy(true);
    say('');
    try {
      await fn(owner.signal);
    } catch (err) {
      if (!owner.signal.aborted) say(err.message);
    } finally {
      if (!owner.signal.aborted) setBusy(false);
    }
  }

  function read(file) {
    if (!file) return;
    work(async (signal) => {
      if (
        !['image/jpeg', 'image/webp', 'image/png', 'application/pdf'].includes(file.type) ||
        !file.size ||
        file.size > 8 * 1024 * 1024
      )
        throw new Error('Choose a PNG, JPG, WebP or PDF up to 8 MB.');
      say('Opening document…');
      const { readPosting } = await import('./readPosting');
      let result;
      try {
        result = (await readPosting(file, say, signal)).trim();
      } catch (e) {
        throw new Error(
          /^(Choose a PDF|Crop the image)/.test(e.message)
            ? e.message
            : 'Cannot read this file. Try a clearer screenshot or an unlocked PDF.',
        );
      }
      signal.throwIfAborted();
      if (!result) throw new Error('No text detected. Try a clearer image or paste the job description.');
      setText((previous) =>
        /^https?:\/\/\S+$/i.test(previous.trim()) ? previous.trim() + '\n' + result : result,
      );
      say('Check the extracted text, remove private details, then fill the form.');
    });
  }

  function extract() {
    work(async (signal) => {
      if (text.length > 30000) throw new Error('Paste a single job posting under 30,000 characters.');
      let job = importJob(text);
      const { id } = linkedIn(job.link);
      let hint = '';
      if (id && (job.description?.length || 0) < 20) {
        say('Checking the public LinkedIn listing…');
        try {
          const response = await fetch(
            (import.meta.env.VITE_API_BASE_URL || '/api') + '/public/job-import',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id }),
              credentials: 'omit',
              signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
            },
          );
          if (!response.ok) throw new Error();
          const remote = await response.json();
          if (!remote.description) throw new Error();
          job = importJob(text, remote);
        } catch {
          hint =
            'LinkedIn did not provide public details. Paste the description or add a screenshot below the link.';
        }
      }
      signal.throwIfAborted();
      if (!hint && job.link && !job.description)
        hint = 'Link added. Paste the job text or add a screenshot to fill in the description.';
      if (!job.description && !job.link)
        throw new Error('Paste a job description or a valid public job link.');
      if (job.description?.length > 20000)
        throw new Error('Shorten the posting to 20,000 characters before importing.');
      fill(job);
      const missing = ['company', 'title', 'description'].filter(
        (key) => !job[key] || (key === 'description' && job[key].length < 20),
      );
      say(
        hint ||
          (missing.length
            ? 'Check the draft below. Please add ' + missing.join(', ') + '.'
            : 'Draft ready. Review the details below before saving.'),
      );
    });
  }

  return (
    <section
      className="card cr-import"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        read(e.dataTransfer.files[0]);
      }}
    >
      <div>
        <h2>
          <ScanText size={21} />
          Smart job import
        </h2>
        <p>
          Paste a WhatsApp message, LinkedIn job link or job description. You can also paste or drop a
          screenshot here.
        </p>
        <input
          ref={input}
          type="file"
          hidden
          style={{ display: 'none' }}
          disabled={busy}
          aria-label="Job posting file"
          accept=".png,.jpg,.jpeg,.webp,.pdf"
          onChange={(e) => {
            read(e.target.files[0]);
            e.target.value = '';
          }}
        />
        <div className="cr-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => input.current.click()}
          >
            <FileUp size={16} />
            Screenshot or PDF
          </button>
          <small>8 MB · 8 pages</small>
        </div>
      </div>
      <div>
        <textarea
          aria-label="Job posting or link"
          rows={4}
          disabled={busy}
          value={text}
          placeholder="Paste a posting or linkedin.com/jobs/view/…"
          onPaste={(e) => {
            if (e.clipboardData.files.length) {
              e.preventDefault();
              read(e.clipboardData.files[0]);
            }
          }}
          onChange={(e) => {
            setText(e.target.value);
            say('');
          }}
        />
        <div className="cr-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !text.trim()}
            onClick={extract}
          >
            Fill job details <ArrowDown size={16} />
          </button>
          <small>Replaces the job fields below. Keeps private notes.</small>
        </div>
        {message && (
          <p role="status" className="cr-message">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
