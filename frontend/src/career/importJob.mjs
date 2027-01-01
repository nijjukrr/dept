const urlPattern = /https?:\/\/[^\s<>"*]+/gi;

function dateValue(value) {
  const iso = value.match(/\b(20\d\d)-(\d\d)-(\d\d)(?=T|\b)/);
  const local = value.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d\d)\b/);
  const english = value
    .replace(/(\d)(st|nd|rd|th)\b/gi, '$1')
    .match(/\b(?:(\d{1,2})[ -]([a-z]+)|([a-z]+)[ -](\d{1,2})),?[ -](20\d\d)\b/i);
  let [, y, m, d] = iso || [];
  if (!iso && local) [, d, m, y] = local;
  if (!iso && !local && english) {
    y = english[5];
    d = english[1] || english[4];
    m =
      'jan feb mar apr may jun jul aug sep oct nov dec'
        .split(' ')
        .indexOf((english[2] || english[3]).slice(0, 3).toLowerCase()) + 1;
  }
  if (!y || !m) return '';
  const result = [y, String(m).padStart(2, '0'), d.padStart(2, '0')].join('-');
  return Number.isFinite(Date.parse(result)) && new Date(result).toISOString().startsWith(result)
    ? result
    : '';
}

export function linkedIn(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return {};
  }
  if (
    url.protocol !== 'https:' ||
    !/^(?:[a-z]{2,3}\.)?linkedin\.com$/i.test(url.hostname) ||
    url.username ||
    url.password ||
    url.port
  )
    return {};
  const path = url.pathname.match(/^\/jobs\/view\/(?:(.+)-)?(\d{5,16})\/?$/);
  const id = path?.[2] || url.searchParams.get('currentJobId');
  if (!id || !/^\d{5,16}$/.test(id)) return {};
  const [title, company] = (path?.[1] || '')
    .split('-at-')
    .map((s) => s.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
  return { id, title, company, link: 'https://www.linkedin.com/jobs/view/' + id + '/' };
}

function clean(value) {
  return value
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(
      /^\[?\d{1,4}[./-]\d{1,2}[./-]\d{1,4},?\s+\d{1,2}:\d\d(?::\d\d)?(?:\s*[ap]m)?\]?\s*(?:-\s*)?[^:\n]{1,65}:\s*/i,
      '',
    )
    .replace(/^[^\p{L}\p{N}₹$]+/u, '')
    .replaceAll('*', '')
    .trim();
}

export function importJob(raw, remote = {}) {
  // WhatsApp sharing links can contain the posting itself. Never request chat URLs.
  if (/^https:\/\/(?:wa\.me|(?:api|web)\.whatsapp\.com)\/\S+$/i.test(raw.trim())) {
    raw = new URL(raw.trim()).searchParams.get('text') || '';
  }
  const lines = [raw, remote.description]
    .filter(Boolean)
    .join('\n')
    .split(/\r?\n/)
    .map(clean)
    .filter((s) => s && !/^forwarded(?: many times)?$/i.test(s));
  const links = (lines.join('\n').match(urlPattern) || [])
    .slice(0, 40)
    .map((v) => v.replace(/[).,;]+$/, ''))
    .filter((v) => {
      try {
        const u = new URL(v);
        return (
          !u.username &&
          !u.password &&
          v.length <= 1024 &&
          !/^(?:wa\.me|(?:chat\.)?whatsapp\.com)$/i.test(u.hostname)
        );
      } catch {
        return false;
      }
    });
  const source = links.map(linkedIn).find((v) => v.id) || {};
  function field(pattern) {
    const re = new RegExp('^(?:' + pattern + ')\\s*(?:[:|–—-]|\\bis\\b)\\s*(.+)$', 'i');
    return lines.map((s) => s.match(re)?.[1]).find(Boolean);
  }
  const hiring = lines
    .map((s) => s.match(/^(.{2,100}?)\s+(?:is\s+)?hiring(?:\s+for)?\s*[:–-]?\s+(.{2,120})$/i))
    .find(Boolean);
  const at = lines.map((s) => s.match(/^([^:]{2,120}?)\s+(?:at|@)\s+([^:]{2,100})$/i)).find(Boolean);
  const link =
    source.link ||
    links.find((l) => lines.some((s) => /^(apply|job link)/i.test(s) && s.includes(l))) ||
    links[0];
  const text = lines
    .filter(
      (s) =>
        !/^(?:apply(?: here)?|job link|link)?\s*[:–-]?\s*https?:\/\/\S+$/i.test(s) &&
        !/^(?:eligibility|eligible (?:branches|batches)|(?:minimum |min\.? )?(?:cgpa|gpa|arrears|backlogs))\b/i.test(
          s,
        ),
    )
    .join('\n');
  const deadline = lines.find((s) =>
    /^(?:application deadline|deadline|last date|apply (?:before|by)|applications? close|closing date)\b/i.test(
      s,
    ),
  );
  const titleLine = lines.find(
    (s) =>
      s.length < 90 &&
      !s.includes(':') &&
      /\b(?:engineer|developer|designer|intern|analyst|manager|scientist|associate)\b/i.test(s),
  );
  const copiedListing =
    titleLine === lines[1] &&
    lines[0]?.length < 80 &&
    !lines[0].includes(':') &&
    lines.some((s) => /^(?:about the job|easy apply|show more)$/i.test(s));
  const job = {
    company:
      remote.company ||
      field('company(?: name)?|employer|organi[sz]ation|hiring company') ||
      hiring?.[1] ||
      (copiedListing && lines[0]) ||
      source.company ||
      at?.[2],
    title:
      remote.title ||
      field('(?:job )?(?:title|role|position)|designation|opening|hiring for') ||
      hiring?.[2] ||
      source.title ||
      at?.[1] ||
      titleLine,
    category: field('(?:job )?category|domain|job function'),
    mode:
      field('work mode|work arrangement|workplace type') ||
      text.match(/\b(?:remote|hybrid|on[- ]?site|work from home)\b/i)?.[0],
    soft: field('soft skills|interpersonal skills'),
    experience:
      field('(?:work )?experience(?: required)?|years of experience') ||
      text.match(/\b\d{1,2}(?:\s*[-–]\s*\d{1,2})?\+? years? (?:of )?experience\b/i)?.[0],
    education: field('education(?: requirements)?|educational qualification|degree'),
    duties: field('(?:key )?responsibilities|duties|what you.ll do'),
    preferred: field('preferred qualifications|nice to have|preferred skills'),
    assessment: field('assessment(?: process)?|test details|online assessment'),
    process: field('interview(?: process| rounds| details)?|selection process'),
    contact: field('recruiter|contact(?: person)?|hr contact'),
    email: text.match(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0],
    subject: field('(?:email )?subject'),
    link,
    website: field('(?:company )?website'),
    location: field('(?:job |work )?location|city') || remote.location,
    salary: field('salary(?: range)?|stipend|ctc|package|compensation'),
    employment:
      field('(?:job|employment|work) type|employment') ||
      remote.employment ||
      text.match(/\b(?:full[- ]time|part[- ]time|internship|contract)\b/i)?.[0],
    deadline: dateValue(deadline || remote.deadline || ''),
    skills: field('(?:technical |required |key )?skills(?: required)?|tech stack|technologies|stack')
      ?.split(/[,;|•]/)
      .map((s) => s.trim())
      .filter((s) => s && s.length <= 60)
      .join(', '),
    description: text,
  };
  return Object.fromEntries(
    Object.entries(job)
      .filter(([, v]) => typeof v === 'string' && v.trim())
      .map(([k, v]) => [k, v.trim()]),
  );
}
