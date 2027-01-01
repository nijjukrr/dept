import { analyze, compare, analytics, mean } from './match.mjs';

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
    obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      Object.keys(obj).every((k) => keys.includes(k)),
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
function jobFields(j) {
  shape(j, [
    'company',
    'title',
    'description',
    'skills',
    'link',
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
  shape(body, ['filename', 'name', 'mime', 'content']);
  const name = string(body.name, 'Version name', 60, 1);
  const { filename, mime, content } = body;
  check(
    typeof filename === 'string' &&
      /^[\p{L}\p{N} _()-][\p{L}\p{N} _().-]{0,99}\.(pdf|txt)$/iu.test(filename) &&
      !filename.includes('..'),
    'Use a simple PDF or TXT filename without paths.',
  );
  const pdf = /\.pdf$/i.test(filename);
  check(mime === (pdf ? 'application/pdf' : 'text/plain'), 'File type does not match its extension.');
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
  if (pdf) {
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
    name,
    filename,
    mime,
    content,
    extracted: string(extracted, 'Resume text', 50000, 40),
  };
}
export function sameJob(snapshot, job) {
  return ['company', 'title', 'skills', 'description'].every((k) => snapshot[k] === job[k]);
}
function dashboard(data) {
  const rows = data.applications.map((a) => {
    const current = data.analyses.find(
      (x) => x.app_id === a.id && x.resume_id === a.resume_id && sameJob(x.snapshot, a.job),
    );
    const rounds = data.interviews.filter(
      (i) => i.app_id === a.id && i.details.result !== 'Cancelled',
    ).length;
    return {
      ...a,
      events: data.events.filter((e) => e.app_id === a.id),
      rounds,
      analysis: current?.result,
    };
  });
  const stats = analytics(rows);
  stats.versions = data.resumes
    .map((r) => [
      r.name,
      mean(data.analyses.filter((x) => x.resume_id === r.id).map((x) => x.result.score)),
    ])
    .filter(([, v]) => v !== null);
  return { ...data, applications: rows, stats };
}
export async function career(op, body, staff, rpc, parsePdf) {
  check(staff ? op === 'placement' : op !== 'placement', 'Access denied.', 403);
  if (op === 'placement' || op === 'list') {
    shape(body, []);
    const data = await rpc({ op });
    if (!staff) return dashboard(data);
    const { scores, best, ...stats } = analytics(data);
    return { stats };
  }
  if (op === 'upload') return rpc(await parseUpload(body, parsePdf));
  if (['file', 'default', 'delete'].includes(op)) {
    shape(body, ['resume_id']);
    return rpc({ op, resume_id: uuid(body.resume_id) });
  }
  if (op === 'status') {
    shape(body, ['app_id', 'status']);
    check(statuses.includes(body.status), 'Unknown application status.');
    return rpc({ op, app_id: uuid(body.app_id), status: body.status });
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
    op === 'save' ? ['job', 'resume_id', 'compare_id', 'app_id'] : ['job', 'resume_id', 'compare_id'],
  );
  const job = jobFields(body.job);
  const { company, title, description, skills } = job;
  const snapshot = { company, title, description, skills };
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
      results.push({ resume_id, result: cached ?? analyze(extracted, snapshot) });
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
    app_id: body.app_id === undefined ? null : uuid(body.app_id),
    job,
    resume_id: ids[0],
    snapshot,
    results,
  });
  return { ...saved, warning };
}
