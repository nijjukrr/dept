import { analyze, compare, analytics, mean, frequencies } from './match.mjs';

export const statuses = [
  'Saved',
  'Preparing',
  'Applied',
  'Under review',
  'Shortlisted',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
];
export const outcomes = ['Scheduled', 'Awaiting result', 'Passed', 'Rejected', 'Cancelled'];
export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
function shape(obj, keys) {
  check(
    obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every((k) => keys.includes(k)),
    'Unexpected request fields.',
  );
}
function string(value, label, max, min = 0) {
  if (value === undefined) value = '';
  check(
    typeof value === 'string' && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value),
    'Invalid ' + label + '.',
  );
  const v = value.trim();
  check(v.length >= min && v.length <= max, label + ' must contain ' + min + '–' + max + ' characters.');
  return v;
}
function uuid(id) {
  check(
    typeof id === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id),
    'Select a valid record.',
  );
  return id.toLowerCase();
}
function url(value) {
  const v = string(value, 'URL', 1024);
  if (!v) return '';
  check(
    /^https?:\/\//i.test(v) && URL.canParse(v) && !new URL(v).username && !new URL(v).password,
    'Use a valid http or https link without credentials.',
  );
  return v;
}
function day(value, required = false) {
  if (!value && !required && [undefined, ''].includes(value)) return '';
  check(
    typeof value === 'string' &&
      /^20\d\d-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
    'Enter a valid calendar date.',
  );
  return value;
}
export const extraFields = {
  category: 'Job category',
  mode: 'Work mode',
  soft: 'Soft skills',
  experience: 'Experience requirements',
  education: 'Education wording',
  duties: 'Responsibilities',
  preferred: 'Preferred qualifications',
  assessment: 'Assessment information',
  process: 'Interview information',
  contact: 'Recruiter or contact',
  email: 'Recruiter email',
  subject: 'Email subject',
  emailLink: 'Email link',
  contactNotes: 'Contact notes',
};
export const sources = [
  'Pasted text',
  'WhatsApp',
  'LinkedIn',
  'Instagram',
  'Telegram',
  'Email',
  'Company website',
  'Public URL',
  'Screenshot',
  'PDF',
  'Manual',
  'Demo sample',
];
export const reminderTypes = {
  assessment: 'Assessment deadline',
  followup: 'Follow up',
  review: 'Review resume',
  practice: 'Practice missing skills',
};
export const finalStages = ['Offer', 'Rejected', 'Withdrawn'];
function originFields(value) {
  if (value === undefined) return { source: 'Manual', state: 'Manual entry' };
  shape(value, ['source', 'original', 'filename', 'reference', 'state', 'confirmed']);
  check(value.confirmed === true, 'Review and confirm the imported posting.');
  check(sources.includes(value.source), 'Select a valid source.');
  check(
    ['Text', 'OCR', 'PDF', 'Public listing', 'Manual correction'].includes(value.state),
    'Check the extraction method.',
  );
  return {
    source: value.source,
    state: value.state,
    original: string(value.original, 'Original text', 51000, 1),
    filename: string(value.filename, 'Source filename', 255),
    reference: url(value.reference),
  };
}
function jobFields(j) {
  shape(j, [
    'company',
    'title',
    'description',
    'skills',
    'link',
    ...Object.keys(extraFields),
    'website',
    'location',
    'employment',
    'salary',
    'deadline',
    'notes',
  ]);
  const skills = string(j.skills, 'Required skills', 500);
  check(
    skills.split(/[,;\n]/).every((s) => !s.trim() || (/[a-z0-9]/i.test(s) && s.length <= 60)),
    'Separate short skill names with commas.',
  );
  return {
    ...Object.fromEntries(
      Object.keys(extraFields)
        .filter((key) => j[key])
        .map((key) => [
          key,
          key === 'emailLink'
            ? url(j[key])
            : string(j[key], extraFields[key], key === 'duties' ? 8000 : 2000),
        ]),
    ),
    company: string(j.company, 'Company', 100, 1).replace(/\s+/g, ' '),
    title: string(j.title, 'Job title', 120, 1).replace(/\s+/g, ' '),
    description: string(j.description, 'Job description', 20000, 20),
    skills,
    link: url(j.link),
    website: url(j.website),
    location: string(j.location, 'Location', 120),
    employment: string(j.employment, 'Employment type', 60),
    salary: string(j.salary, 'Salary', 80),
    deadline: day(j.deadline),
    notes: string(j.notes, 'Notes', 3000),
  };
}
function interview(j) {
  shape(j, ['round', 'date', 'type', 'result', 'feedback', 'preparation', 'action', 'followup']);
  check(outcomes.includes(j.result), 'Choose an interview result.');
  const date = day(j.date, true),
    followup = day(j.followup);
  check(!followup || followup >= date, 'Follow-up must be on or after the interview.');
  return {
    round: string(j.round, 'Round', 100, 1),
    date,
    type: string(j.type, 'Interview type', 80, 1),
    result: j.result,
    feedback: string(j.feedback, 'Feedback', 2500),
    preparation: string(j.preparation, 'Preparation notes', 2500),
    action: string(j.action, 'Next action', 500),
    followup,
  };
}
export async function parseUpload(body, parsePdf) {
  shape(body, ['filename', 'name', 'mime', 'content', 'target']);
  const name = string(body.name, 'Version name', 60, 1);
  const { filename, mime, content } = body;
  check(
    typeof filename === 'string' &&
      /^[\p{L}\p{N} _()-][\p{L}\p{N} _().-]{0,99}\.(pdf|docx|txt)$/iu.test(filename) &&
      !filename.includes('..'),
    'Use a simple PDF, DOCX or TXT filename without paths.',
  );
  const pdf = /\.pdf$/i.test(filename);
  const word = /\.docx$/i.test(filename);
  check(
    mime ===
      (word
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : pdf
          ? 'application/pdf'
          : 'text/plain'),
    'File type does not match its extension.',
  );
  check(
    typeof content === 'string' &&
      content.length > 0 &&
      content.length <= 1398104 &&
      content.length % 4 === 0 &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(content),
    'Choose a valid file up to 1 MB.',
  );
  const raw = atob(content);
  check(raw.length <= 1048576, 'Resume must be at most 1 MB.');
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  let extracted;
  if (word) {
    try {
      const { docxText } = await import('./docx.mjs');
      extracted = docxText(bytes);
    } catch {
      check(false, 'Use a valid, unlocked DOCX without macros or embedded files.');
    }
  } else if (pdf) {
    // An OpenAction destination array just sets the initial page and zoom.
    check(
      /^%PDF-\d\.\d/.test(raw) &&
        raw.trimEnd().endsWith('%%EOF') &&
        !/\/(?:JavaScript|JS|OpenAction(?!\s*\[)|Launch|EmbeddedFile|RichMedia|Encrypt)\b/.test(raw),
      'Use a plain, unlocked PDF without scripts or attachments.',
    );
    try {
      extracted = await parsePdf(bytes);
    } catch {
      check(false, 'Cannot read this PDF. Use an unlocked text PDF of up to 6 pages or a TXT file.');
    }
  } else {
    check(
      !raw.startsWith('%PDF-') && !raw.startsWith('MZ') && !raw.startsWith('PK\x03\x04'),
      'Choose a plain UTF-8 text resume.',
    );
    try {
      extracted = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      check(false, 'Use a UTF-8 text resume.');
    }
  }
  check(
    typeof extracted === 'string' && extracted.trim().length >= 40 && extracted.length <= 50000,
    'Include 40–50,000 readable characters. Scanned images need text extraction first.',
  );
  return {
    op: 'upload',
    target: string(body.target, 'Target role', 100),
    name,
    filename,
    mime,
    content,
    extracted: string(extracted, 'Resume text', 50000, 40),
  };
}
function snapshotOf(job) {
  const { company, title, description, skills } = job;
  return {
    company,
    title,
    description,
    skills,
    ...Object.fromEntries(
      ['duties', 'experience', 'preferred', 'education', 'soft']
        .filter((k) => job[k])
        .map((k) => [k, job[k]]),
    ),
  };
}
function calculate(text, snapshot) {
  const { description, duties, experience, preferred, education, soft } = snapshot;
  return analyze(text, {
    ...snapshot,
    description: [description, duties, experience, preferred, education, soft]
      .filter(Boolean)
      .filter((v, i, a) => !a.slice(0, i).some((s) => s.includes(v)))
      .join('\n'),
  });
}
export function sameJob(snapshot, job) {
  const expected = snapshotOf(job);
  return Object.keys({ ...snapshot, ...expected }).every((k) => snapshot[k] === expected[k]);
}
function dashboard(data) {
  const rows = data.applications.map((a) => {
    const current = data.analyses.find(
      (x) => x.app_id === a.id && x.resume_id === a.resume_id && sameJob(x.snapshot, a.job),
    );
    const rounds = data.interviews.filter(
      (i) => i.app_id === a.id && i.details.result !== 'Cancelled',
    ).length;
    const applied = data.events.find((e) => e.app_id === a.id && e.status === 'Applied');
    return {
      ...a,
      events: data.events.filter((e) => e.app_id === a.id),
      rounds,
      analysis: current?.result,
      analysis_id: current?.id,
      applied_on: applied?.details?.date || applied?.created_at?.slice(0, 10),
    };
  });
  const stats = analytics(rows);
  stats.sources = frequencies(rows.map((row) => row.origin?.source || 'Unspecified'));
  const periods = new Map();
  for (const x of data.analyses) {
    const month = x.created_at.slice(0, 7);
    if (!periods.has(month)) periods.set(month, []);
    periods.get(month).push(x.result.score);
  }
  stats.trend = Array.from(periods, ([month, scores]) => [month, mean(scores)]).sort();
  stats.versions = data.resumes
    .map((r) => [r.name, mean(data.analyses.filter((x) => x.resume_id === r.id).map((x) => x.result.score))])
    .filter(([, v]) => v !== null);
  return { ...data, applications: rows, stats };
}
export async function career(op, body, staff, rpc, parsePdf) {
  check(!staff && op !== 'placement', 'Access denied.', 403);
  if (op === 'list') {
    shape(body, []);
    return dashboard(await rpc({ op }));
  }
  if (op === 'studio' || op === 'studioSave') {
    shape(body, op === 'studio' ? ['resume_id', 'app_id'] : ['resume_id', 'app_id', 'document', 'revision']);
    const args = {
      op,
      resume_id: body.resume_id ? uuid(body.resume_id) : null,
      app_id: body.app_id ? uuid(body.app_id) : null,
    };
    check(!args.app_id || args.resume_id, 'Choose a master resume.');
    if (op === 'studioSave') {
      const { revision, document } = body;
      check(Number.isSafeInteger(revision) && revision >= 0 && revision < 2147483647, 'Invalid revision.');
      check(
        document &&
          typeof document === 'object' &&
          !Array.isArray(document) &&
          new TextEncoder().encode(JSON.stringify(document)).length <= 400000,
        'Draft too large or invalid.',
      );
      if (!args.resume_id) {
        shape(document, ['provider', 'model', 'tone', 'pause', 'language', 'queue', 'letterStyle', 'tailorStyle']);
        if (document.tailorStyle !== undefined) string(document.tailorStyle, 'Tailoring instructions', 400);
        if (document.letterStyle !== undefined) string(document.letterStyle, 'Letter instructions', 400);
        if (document.queue) {
          shape(document.queue, ['master', 'jobs']);
          uuid(document.queue.master);
          check(
            Array.isArray(document.queue.jobs) && document.queue.jobs.length <= 20,
            'Choose up to 20 jobs.',
          );
          document.queue.jobs.forEach(uuid);
        }
        check(
          ['ollama', 'studio', 'llama'].includes(document.provider) &&
            typeof document.model === 'string' &&
            /^[\w.:/-]{1,100}$/.test(document.model) &&
            !/cloud/i.test(document.model),
          'Choose a local model.',
        );
        check(
          ['Professional', 'Warm', 'Concise'].includes(document.tone) &&
            Number.isInteger(document.pause) &&
            document.pause >= 0 &&
            document.pause <= 60 &&
            typeof document.language === 'string' &&
            /^[a-zA-Z ]{2,25}$/.test(document.language),
          'Invalid writing settings.',
        );
      }
      Object.assign(args, { revision, document });
    }
    return rpc(args);
  }
  if (op === 'preview') {
    shape(body, ['resume_id']);
    const { extracted } = await rpc({ op: 'text', resume_id: uuid(body.resume_id) });
    return { extracted };
  }
  if (op === 'evaluate') {
    shape(body, ['resume_id', 'ids']);
    const resume_id = uuid(body.resume_id);
    check(Array.isArray(body.ids) && body.ids.length > 0 && body.ids.length <= 20, 'Choose 1–20 jobs.');
    const ids = body.ids.map(uuid);
    check(new Set(ids).size === ids.length, 'Choose distinct jobs.');
    const { extracted, jobs } = await rpc({ op, resume_id, ids });
    check(jobs.length === ids.length, 'One or more jobs are unavailable.', 404);
    const rows = jobs.map(({ id, job, status, source }) => {
      const snapshot = snapshotOf(job);
      const base = { app_id: id, snapshot, status, source, resume_id };
      try {
        return { ...base, result: calculate(extracted, snapshot) };
      } catch {
        return { ...base, error: 'Add specific skills or more detail and retry.' };
      }
    });
    const results = rows
      .filter((r) => r.result)
      .map(({ app_id, snapshot, result }) => ({ app_id, snapshot, result }));
    if (results.length) await rpc({ op: 'record', resume_id, results });
    return { rows, analyzed_at: new Date().toISOString() };
  }
  if (op === 'reminders') {
    shape(body, ['app_id', 'reminders']);
    shape(body.reminders, Object.keys(reminderTypes));
    return rpc({
      op,
      app_id: uuid(body.app_id),
      reminders: Object.fromEntries(Object.entries(body.reminders).filter(([, d]) => day(d))),
    });
  }
  if (op === 'upload') return rpc(await parseUpload(body, parsePdf));
  if (['file', 'default', 'delete'].includes(op)) {
    shape(body, ['resume_id']);
    return rpc({ op, resume_id: uuid(body.resume_id) });
  }
  if (op === 'status') {
    shape(body, ['app_id', 'status', 'confirmed', 'reason', 'proof', 'date']);
    if (finalStages.includes(body.status)) check(body.confirmed === true, 'Confirm the outcome first.');
    check(statuses.includes(body.status), 'Unknown application status.');
    return rpc({
      op,
      app_id: uuid(body.app_id),
      status: body.status,
      details: {
        date: day(body.date),
        reason: string(body.reason, 'Outcome notes', 2000),
        proof: url(body.proof),
      },
    });
  }
  if (op === 'interview') {
    shape(body, ['app_id', 'round_id', 'details']);
    return rpc({
      op,
      app_id: uuid(body.app_id),
      round_id: body.round_id === undefined ? null : uuid(body.round_id),
      details: interview(body.details),
    });
  }
  check(['analyze', 'save'].includes(op), 'Unknown operation.', 404);
  shape(
    body,
    op === 'save'
      ? ['job', 'resume_id', 'compare_id', 'app_id', 'origin']
      : ['job', 'resume_id', 'compare_id'],
  );
  const job = jobFields(body.job);
  const snapshot = snapshotOf(job);
  const origin = op === 'save' && !body.app_id ? originFields(body.origin) : undefined;
  const ids = [uuid(body.resume_id)];
  if (body.compare_id !== undefined) {
    const second = uuid(body.compare_id);
    check(ids[0] !== second, 'Select two different resume versions.');
    ids.push(second);
  }
  const results = [];
  for (const resume_id of ids) {
    const { extracted, cached } = await rpc({ op: 'text', resume_id, snapshot });
    try {
      results.push({ resume_id, result: cached ?? calculate(extracted, snapshot) });
    } catch {
      break;
    }
  }
  const warning =
    results.length !== ids.length
      ? 'Analysis unavailable. Add specific skills or a more detailed job description and retry.'
      : null;
  if (op === 'analyze') {
    check(!warning, warning, 422);
    return {
      results,
      comparison: results.length === 2 ? compare(results[0].result, results[1].result) : null,
    };
  }
  const saved = await rpc({
    op,
    origin,
    app_id: body.app_id === undefined ? null : uuid(body.app_id),
    job,
    resume_id: ids[0],
    snapshot,
    results,
  });
  return { ...saved, warning };
}
