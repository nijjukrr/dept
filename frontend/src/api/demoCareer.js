import { career, check, sameJob } from '../../../backend/career/service.mjs';
const key = 'inceptron-demo-career';
const row = () => ({ id: crypto.randomUUID(), created_at: new Date().toISOString() });

async function parsePdf(bytes) {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
  GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const task = getDocument({ data: bytes, isEvalSupported: false });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 6) throw Error();
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      text += items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n';
    }
    return text;
  } finally {
    await task.destroy();
  }
}

export async function demoCareer(config) {
  const role = sessionStorage.getItem('SIET_demo_role');
  check(['student', 'advisor', 'hod'].includes(role), 'Choose a demo role.');
  const data = JSON.parse(sessionStorage.getItem(key) || 'null') || {
    resumes: [],
    applications: [],
    analyses: [],
    events: [],
    interviews: [],
  };
  const { applications, resumes, analyses, events, interviews } = data;
  const rpc = async (args) => {
    const { op, app_id, resume_id, job, status, details, round_id } = args;
    if (op === 'list')
      return {
        ...data,
        resumes: resumes.map(({ id, name, filename, mime, is_default, created_at }) => ({
          id,
          name,
          filename,
          mime,
          is_default,
          created_at,
        })),
      };
    if (op === 'placement')
      return applications.map((a) => ({
        ...a,
        events: events.filter((e) => e.app_id === a.id),
        rounds: interviews.filter((i) => i.app_id === a.id && i.details.result !== 'Cancelled').length,
        analysis: analyses.find(
          (x) => x.app_id === a.id && x.resume_id === a.resume_id && sameJob(x.snapshot, a.job),
        )?.result,
      }));
    const r = resumes.find((v) => v.id === resume_id);
    if (resume_id) check(r, 'Version unavailable.');
    if (op === 'text' || op === 'file') return r;
    if (op === 'upload') {
      check(
        !resumes.some((v) => v.name.toLowerCase() === args.name.toLowerCase()),
        'Choose a different version name.',
      );
      const version = { ...row(), ...args, is_default: !resumes.length };
      resumes.unshift(version);
      return { id: version.id };
    }
    if (op === 'default')
      resumes.forEach((v) => {
        v.is_default = v === r;
      });
    if (op === 'delete') {
      check(
        ![...applications, ...analyses].some((a) => a.resume_id === resume_id),
        'A version in use must be kept.',
      );
      resumes.splice(resumes.indexOf(r), 1);
      if (r.is_default && resumes.length) resumes[0].is_default = true;
    }
    let a = applications.find((v) => v.id === app_id);
    if (app_id) check(a, 'Application unavailable.');
    if (op === 'save') {
      check(
        !applications.some(
          (v) =>
            v !== a &&
            v.job.title.toLowerCase() === job.title.toLowerCase() &&
            v.job.company.toLowerCase() === job.company.toLowerCase(),
        ),
        'This company and role are already tracked.',
      );
      if (!a) {
        a = { ...row(), status: 'Saved' };
        applications.unshift(a);
        events.push({ ...row(), app_id: a.id, status: a.status });
      }
      Object.assign(a, { job, resume_id });
      for (const result of args.results)
        if (
          !analyses.some(
            (x) => x.app_id === a.id && x.resume_id === result.resume_id && sameJob(x.snapshot, job),
          )
        ) {
          analyses.unshift({ ...row(), app_id: a.id, snapshot: args.snapshot, ...result });
        }
    }
    if (op === 'status' && a.status !== status) {
      a.status = status;
      events.push({ ...row(), app_id, status });
    }
    if (op === 'interview') {
      if (round_id) {
        const item = interviews.find((i) => i.id === round_id && i.app_id === app_id);
        check(item, 'Interview unavailable.');
        item.details = details;
      } else interviews.push({ ...row(), app_id, details });
    }
    return { id: a?.id };
  };
  const op = config.url.split('/').pop();
  const result = await career(op, JSON.parse(config.data), role !== 'student', rpc, parsePdf);
  if (!['list', 'file', 'placement', 'analyze'].includes(op)) {
    try {
      sessionStorage.setItem(key, JSON.stringify(data));
    } catch {
      throw Error('This demo tab is full. Use smaller sample files.');
    }
  }
  return result;
}
