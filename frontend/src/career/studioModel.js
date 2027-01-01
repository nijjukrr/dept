import { DEFAULT_SECTION_META } from './upstream/lib/utils/section-helpers';
import { calculateMatchStats, extractKeywords, keywordInText } from './upstream/lib/utils/keyword-matcher';
import { changeUnitKeys } from './upstream/lib/tailor/change-units';

const labels = {
  summary: /^(?:professional |career |personal )?(?:profile|summary|objective|about me)$/i,
  workExperience:
    /^(?:(?:work|professional|relevant|industry) )?(?:experience|employment|work history|internships?)$/i,
  personalProjects: /^(?:(?:academic|selected|personal|technical) )?projects?$/i,
  education: /^(?:education|academic qualifications|academics)$/i,
  additional: /^(?:(?:technical|core|key) )?(?:skills(?: & awards)?|technologies|competencies)$/i,
  custom:
    /^(?:awards|certifications?|training|references|interests|achievements|leadership|volunteering|publications|languages|courses?|activities|positions of responsibility)$/i,
};
export const defaults = {
  template: 'swiss-single',
  base: 3,
  margin: 38,
  paper: 'A4',
  accent: 'blue',
  compact: false,
  line: 3,
  gap: 3,
  icons: false,
};
export function parseMaster(text) {
  const sections = [{ id: 'personalInfo', title: 'Contact', text: '' }];
  for (const line of text.split(/\r?\n/)) {
    const heading = line.trim().replace(/:$/, '');
    let id = Object.keys(labels).find((k) => labels[k].test(heading));
    if (id) {
      if (id === 'custom' || sections.some((s) => s.id === id)) id = 'custom' + sections.length;
      sections.push({ id, title: heading, text: '' });
    } else {
      const s = sections.at(-1);
      s.text += line.trim() + '\n';
    }
  }
  const head = sections[0];
  if (head.text.trim().length > 0 && sections.length === 1) {
    const lines = head.text.trim().split('\n');
    const start = lines.findIndex(
      (s, i) => s.length > 65 || (i > 0 && !/@|https?:|^\+?[\d ()-]{7,}/.test(s)),
    );
    if (start >= 0) {
      head.text = lines.slice(0, start).join('\n');
      sections.push({ id: 'summary', title: 'Summary', text: lines.slice(start).join('\n') });
    }
  }
  return sections.map((s) => ({ ...s, text: s.text.trim() }));
}
export const resumeText = (sections) =>
  sections
    .filter((s) => !s.hidden && s.text.trim())
    .map((s) => (s.id === 'personalInfo' ? '' : s.title + '\n') + s.text.trim())
    .join('\n\n');
const clean = (line) => line.replace(/^[•●▪*-]\s*/, '').trim();
export function toTemplate(sections) {
  const data = {
    personalInfo: {},
    summary: '',
    workExperience: [],
    education: [],
    personalProjects: [],
    customSections: {},
    sectionMeta: [],
    additional: { technicalSkills: [], languages: [], certificationsTraining: [], awards: [] },
  };
  sections.forEach(({ id, title, text, hidden }, order) => {
    const def = DEFAULT_SECTION_META.find((s) => s.key === id);
    data.sectionMeta.push({
      ...(def || { key: id, id, isDefault: false, sectionType: 'text' }),
      order,
      displayName: title,
      isVisible: !hidden,
    });
    if (hidden || !text.trim()) return;
    if (id === 'personalInfo') {
      const other = [];
      for (const part of text
        .split(/\n|\s+\|\s+/)
        .map((s) => s.trim())
        .filter(Boolean)) {
        const p = data.personalInfo;
        if (/^[^\s@]+@[^\s@]+$/.test(part) && !p.email) p.email = part;
        else if (/^\+?[\d ()-]{7,}$/.test(part) && !p.phone) p.phone = part;
        else if (/^https:\/\/\S+$/i.test(part) && !p.website) p.website = part;
        else other.push(part);
      }
      data.personalInfo.name = other.shift() || '';
      data.personalInfo.title = other.shift() || '';
      data.personalInfo.location = other.join(' · ');
    } else if (id === 'summary') data.summary = text;
    else if (id === 'additional')
      data.additional.technicalSkills = text
        .split(/[,\n;]/)
        .map(clean)
        .filter(Boolean);
    else if (['workExperience', 'education', 'personalProjects'].includes(id)) {
      data[id] = text
        .trim()
        .split(/\n\s*\n/)
        .map((block, i) => {
          const [first, ...bullets] = block.split('\n').map(clean);
          const [name, sub = '', years = '', ...other] = first.split(/\s+\|\s+/);
          const description = [...other, ...bullets].filter(Boolean);
          const base = { id: i + 1, years, description, location: '' };
          if (id === 'education')
            return { ...base, institution: name, degree: sub, description: description.join(' · ') };
          return id === 'workExperience'
            ? { ...base, title: name, company: sub }
            : { ...base, name, role: sub };
        });
    } else data.customSections[id] = { text, sectionType: 'text' };
  });
  return data;
}

// Follow Resume Matcher's ATS categories. Omit unavailable dimensions and reweight.
export function diagnose(sections, job) {
  const text = resumeText(sections);
  const keywords = extractKeywords(job?.description || '');
  const stats = calculateMatchStats(text, keywords);
  const skills = extractKeywords(job?.skills || '');
  const role = extractKeywords(job?.title || '');
  const dates = [...text.matchAll(/\b(?:[A-Za-z]{3,9} |[01]?\d[-/])?(?:19|20)\d{2}\b/g)].map((m) =>
    m[0].replace(/\d+/g, '#').replace(/[a-z]+/gi, 'M'),
  );
  const needed = ['education', 'additional', 'workExperience'];
  const missing = needed.filter(
    (id) =>
      !sections.some(
        (s) =>
          !s.hidden &&
          s.text.trim() &&
          (id === s.id || (id === 'workExperience' && s.id === 'personalProjects')),
      ),
  );
  const checks = [
    ['Keywords', 40, keywords.size ? stats.matchPercentage : null],
    ['Skills', 20, skills.size ? calculateMatchStats(text, skills).matchPercentage : null],
    ['Role', 15, role.size ? calculateMatchStats(text, role).matchPercentage : null],
    ['Sections', 15, 100 * (1 - missing.length / 3)],
    [
      'Dates',
      10,
      dates.length >= 2
        ? (100 * Math.max(...[...new Set(dates)].map((v) => dates.filter((x) => x === v).length))) /
          dates.length
        : null,
    ],
  ].filter((c) => c[2] != null);
  return {
    checks,
    score: Math.round(checks.reduce((n, c) => n + c[1] * c[2], 0) / checks.reduce((n, c) => n + c[1], 0)),
    gaps: [...keywords].filter((k) => !keywordInText(k, text)),
    matched: [...stats.matchedKeywords],
    missing: missing.map((id) => DEFAULT_SECTION_META.find((s) => s.id === id).displayName),
    long: text.split('\n').filter((l) => l.split(/\s+/).length > 35).length,
  };
}
export function evidence(sections, job) {
  const terms = extractKeywords([job.title, job.description, job.skills].join(' '));
  const items = [];
  for (const s of sections) {
    if (s.hidden || !['summary', 'workExperience', 'personalProjects'].includes(s.id)) continue;
    const lines = s.text.split('\n');
    lines.forEach((line, i) => {
      if (
        s.id !== 'summary' &&
        (i === 0 || !lines[i - 1].trim()) &&
        (lines[i + 1]?.trim() || line.includes('|'))
      )
        return;
      if (line.length < 18 || line.length > 500 || /@|https?:|\d{4}[-/]/i.test(line)) return;
      items.push({
        id: s.id,
        index: i,
        original_value: line,
        rank: calculateMatchStats(line, terms).matchCount,
      });
    });
  }
  return items.sort((a, b) => b.rank - a.rank);
}
// Only reorder skills already supplied by the author. A job can never add a skill.
export function orderedSkills(master, job) {
  const section = master.find((s) => s.id === 'additional' && !s.hidden);
  if (!section) return [];
  const skills = section.text
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (skills.length < 2 || skills.some((s) => s.includes(':'))) return [];
  const requirements = [job.title, job.skills, job.description].join(' ');
  const rank = (s) => Number(keywordInText(s.toLowerCase(), requirements));
  const sorted = skills.slice().sort((a, b) => rank(b) - rank(a));
  if (sorted.join() === skills.join()) return [];
  return [
    {
      id: section.id,
      key: 'skills',
      index: -1,
      original_value: section.text,
      new_value: sorted.join(', '),
      state: 'pending',
    },
  ];
}
export function proposedChanges(items, values) {
  const changes = items
    .map((item, i) => ({
      ...item,
      field_path: item.id + '[' + item.index + '].description',
      new_value: String(values['line' + i] || '').trim(),
    }))
    .filter((c) => c.new_value && clean(c.original_value) !== clean(c.new_value));
  const keys = changeUnitKeys(changes);
  return changes.map((c, i) => ({ ...c, key: keys[i], state: 'pending' }));
}
