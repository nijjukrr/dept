import { statuses } from '../../../backend/career/service.mjs';

export function suggestedStage(subject) {
  const s = subject.toLowerCase();
  if (
    /\b(?:job alert|newsletter|tips|webinar|job openings|apply now|not an offer|sample questions|cancelled|canceled|rescheduled|expired)\b/.test(
      s,
    )
  )
    return;
  if (
    /\b(?:application (?:was |has been )?(?:declined|rejected)|not (?:shortlisted|selected|moving forward)|unsuccessful application|regret to inform|rejection)\b/.test(
      s,
    )
  )
    return 'Rejected';
  if (/\b(?:offer letter|offer of employment|job offer|employment offer)\b/.test(s)) return 'Offer';
  if (
    /\b(?:interview (?:invitation|request|schedule|scheduled|confirmation)|invite(?:d)? (?:you )?(?:for|to) (?:an? )?interview|invitation to interview)\b/.test(
      s,
    )
  )
    return 'Interview';
  if (/\b(?:online assessment|coding (?:test|challenge)|assessment (?:invitation|link))\b/.test(s))
    return 'Assessment';
  if (/\bshortlisted\b/.test(s)) return 'Shortlisted';
  if (/\bunder review\b/.test(s)) return 'Under review';
  if (
    /\b(?:application (?:has been |was )?(?:received|submitted|confirmation)|thank you for applying|thanks for applying|received your application)\b/.test(
      s,
    )
  )
    return 'Applied';
}

const normalize = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
function contains(text, phrase) {
  const term = normalize(phrase);
  return term.length >= 2 && (' ' + normalize(text) + ' ').includes(' ' + term + ' ');
}
export function mailSuggestions(messages, apps) {
  const results = new Map();
  for (const msg of [...messages].sort((a, b) => b.time - a.time)) {
    const stage = suggestedStage(msg.subject);
    if (!stage) continue;
    const matches = apps.filter(
      (a) => contains(msg.subject, a.job.company) || contains(msg.from, a.job.company),
    );
    const specific = matches.filter((a) => contains(msg.subject, a.job.title));
    const candidates = specific.length ? specific : matches;
    if (candidates.length !== 1) continue;
    const [app] = candidates;
    if (
      ['Rejected', 'Offer', 'Withdrawn'].includes(app.status) ||
      statuses.indexOf(stage) <= statuses.indexOf(app.status)
    )
      continue;
    const changed = Math.max(0, ...(app.events || []).map((e) => Date.parse(e.created_at) || 0));
    if (msg.time < changed && app.status !== 'Saved') continue;
    if (!results.has(app.id)) results.set(app.id, { ...msg, app, stage });
  }
  return [...results.values()];
}

export const scope = 'https://www.googleapis.com/auth/gmail.metadata';
export async function readInbox(token, signal, request = fetch) {
  const get = async (path) => {
    const res = await request('https://gmail.googleapis.com/gmail/v1/users/me/messages' + path, {
      headers: { Authorization: 'Bearer ' + token },
      signal,
      credentials: 'omit',
      redirect: 'error',
    });
    if (!res.ok)
      throw new Error(
        res.status === 401
          ? 'Session expired. Connect Gmail again.'
          : 'Could not check Gmail. Check permissions and try again.',
      );
    return res.json();
  };
  const { messages = [] } = await get('?labelIds=INBOX&maxResults=25&fields=messages(id)');
  const headers = [];
  for (let i = 0; i < messages.length; i += 5) {
    const batch = await Promise.all(
      messages
        .slice(i, i + 5)
        .map(({ id }) =>
          get(
            '/' +
              encodeURIComponent(id) +
              '?format=metadata&metadataHeaders=Subject&metadataHeaders=From&fields=id,internalDate,payload(headers)',
          ),
        ),
    );
    for (const { id, internalDate, payload } of batch) {
      const header = (name) => payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value || '';
      headers.push({ id, time: Number(internalDate), subject: header('subject'), from: header('from') });
    }
  }
  return headers;
}

export function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Google sign-in could not load. Check the connection and try again.'));
    };
    document.head.append(script);
  });
}
