const vocabulary =
  'JavaScript|TypeScript|React|Node.js|Next.js|Vue|Angular|Svelte|HTML|CSS|Tailwind|Redux|Figma|Accessibility|Design systems|UX|UI|Python|Java|Go|C|C++|C#|.NET|Rust|Ruby|PHP|Scala|Kotlin|Swift|Bash|Linux|Ubuntu|Shell|Spring|Django|Flask|FastAPI|Express|Rails|GraphQL|REST|APIs|SQL|MySQL|PostgreSQL|SQLite|Redis|MongoDB|Elasticsearch|Kafka|Spark|Tableau|Power BI|Excel|Pandas|NumPy|R|Statistics|Machine learning|Deep learning|LLMs|PyTorch|TensorFlow|NLP|Data science|ETL|Analytics|AWS|GCP|Azure|Docker|Kubernetes|Cloud|Microservices|Distributed systems|Terraform|CI/CD|Git|GitHub|Testing|Selenium|Jest|Playwright|Networking|Security|Observability|Grafana|Prometheus|Agile|Algorithms|Data structures|Communication|Leadership'.split(
    '|',
  );
const aliases = new Map(
  Object.entries({
    js: 'javascript',
    ts: 'typescript',
    reactjs: 'react',
    'react.js': 'react',
    nodejs: 'node.js',
    golang: 'go',
    postgres: 'postgresql',
    k8s: 'kubernetes',
    api: 'apis',
    restful: 'rest',
    ml: 'machine learning',
    llm: 'llms',
    'amazon web services': 'aws',
    'google cloud': 'gcp',
    'continuous integration': 'ci/cd',
    'express.js': 'express',
    'vue.js': 'vue',
  }),
);
const normalize = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\bmachine-learning\b/g, 'machine learning')
    .replace(/\b(bachelors?|b\.?tech|b\.?sc)\b/g, 'bachelor')
    .replace(/\b(masters?|m\.?tech|m\.?sc)\b/g, 'master')
    .replace(/\bci\/cd\b/g, 'cicd')
    .replaceAll('/', ' ')
    .replace(/\bcicd\b/g, 'ci/cd')
    .replace(/[^a-z0-9+#./]+/g, ' ')
    .replace(/[./]+(?= |$)/g, '')
    .trim();
const unique = (values) => [...new Set(values)];
function index(text) {
  const normalized = normalize(text);
  const words = normalized.split(' ');
  const terms = new Set(words);
  for (let i = 1; i < words.length; i++) terms.add(words[i - 1] + ' ' + words[i]);
  for (const [key, term] of aliases) if (terms.has(key)) terms.add(term);
  return (word) => {
    const key = normalize(word);
    if (word === 'C') return /\bC\b(?![+#])/.test(text);
    if (['Go', 'R', 'REST', 'Express'].includes(word)) {
      return (
        new RegExp('\\b' + word + '\\b').test(text) ||
        (word === 'Go' && /\bgolang\b/i.test(text)) ||
        (word === 'REST' && /\brestful\b/i.test(text)) ||
        (word === 'Express' && /\bexpress\.js\b/i.test(text))
      );
    }
    return terms.has(aliases.get(key) || key) || (' ' + normalized + ' ').includes(' ' + key + ' ');
  };
}
const stop = new Set(
  'that with your this from have will work team teams years skills including experience about more should like looking role ability join must need able using working company their what job who our into across other within well strong build great knowledge including understanding preferred required related least such help candidate also these some applicants apply equal opportunity employment benefits employees people include responsibilities which they position through would environment range salary here make hiring qualifications where when only based product products'.split(
    ' ',
  ),
);
function keywords(text) {
  const freq = new Map();
  for (const word of normalize(text).split(' ')) {
    if (!/^[a-z]{4,25}$/.test(word) || stop.has(word)) continue;
    freq.set(word, (freq.get(word) || 0) + 1);
  }
  return [...freq]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([word]) => word);
}
const headings =
  /^(?:professional |relevant |technical |work |personal |selected |academic )?(experience|employment|internships?|projects?|education|qualifications|skills|summary|certifications?|awards|languages|interests|profile)\s*[:–-]?\s*$/i;
function sections(text) {
  const parts = {};
  let current = 'intro';
  for (const line of text.split(/\r?\n/)) {
    const hit = line.trim().match(headings);
    if (hit) {
      current = hit[1]
        .toLowerCase()
        .replace(/^(employment|internships?)$/, 'experience')
        .replace(/^projects?$/, 'projects')
        .replace('qualifications', 'education');
    } else parts[current] = (parts[current] || '') + line + '\n';
  }
  return parts;
}
const difference = (a, b) => a.filter((value) => !b.includes(value));
export function analyze(text, { description, skills = '', title, company = '' }) {
  // Ignore clearly marked benefits/legal copy and generic company introductions.
  const body = description.split(
    /\b(?:pay transparency|what we offer (?:colleagues|you)|compensation (?:rewards|for this role)|equal opportunity employer|benefits and perks)\b/i,
  )[0];
  const start = body.search(
    /\b(?:we are hiring|about the role|the opportunity:|what you(?:'|’| )ll do at|what you will be doing)\b/i,
  );
  const focus = start > 0 && body.length - start > 350 ? body.slice(start) : body;
  const companyWords = new Set(normalize(company).split(' '));
  const jd =
    title +
    ' ' +
    focus
      .split(/\s+/)
      .filter((word) => !companyWords.has(normalize(word)))
      .join(' ');
  const has = index(jd),
    resume = index(text);
  const required = vocabulary.filter(has);
  for (const manual of skills
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean)) {
    if (!required.some((s) => normalize(s) === (aliases.get(normalize(manual)) || normalize(manual))))
      required.push(manual);
  }
  const terms = keywords(jd);
  if (!terms.length && !required.length) throw Error('No keywords');
  const parts = sections(text);
  const evidence = unique([...required, ...terms]);
  const education = [
    'degree',
    'bachelor',
    'master',
    'university',
    'phd',
    'computer science',
    'engineering',
    'mathematics',
    'statistics',
    'diploma',
  ].filter(has);
  const factors = [];
  function measure(name, weight, targets, lookup) {
    const matched = targets.filter(lookup);
    const ratio = targets.length ? matched.length / targets.length : null;
    factors.push({
      name,
      weight: ratio === null ? 0 : weight,
      percent: ratio === null ? null : Math.round(ratio * 100),
      matched,
      total: targets.length,
    });
    return matched;
  }
  const matched = measure('Technical skills', 45, required, resume);
  const hits = measure('Keywords', 25, terms, resume);
  measure('Experience', 12, evidence, index(parts.experience || ''));
  measure('Projects', 10, evidence, index(parts.projects || ''));
  measure('Education', 8, education, index(parts.education || ''));
  const total = factors.reduce((sum, f) => sum + f.weight, 0);
  const score = Math.round(factors.reduce((sum, f) => sum + f.weight * f.percent, 0) / total);
  const warnings = [];
  for (const key of ['projects', 'experience', 'education'])
    if (!parts[key]?.trim()) warnings.push('No separate ' + key + ' heading detected.');
  if (text.includes('�')) warnings.push('Some characters could not be read.');
  if (text.trim().length < 200) warnings.push('Very little text extracted. Check your original document.');
  return {
    score,
    required,
    matched,
    missing: difference(required, matched),
    keywords: hits,
    missingKeywords: difference(terms, hits),
    factors,
    warnings,
  };
}
export function compare(before, after) {
  return {
    previous: before.score,
    next: after.score,
    delta: after.score - before.score,
    added: difference(after.keywords, before.keywords),
    removed: difference(before.keywords, after.keywords),
    gained: difference(after.matched, before.matched),
    lost: difference(before.matched, after.matched),
    changes: after.factors
      .filter((f, i) => f.percent !== before.factors[i].percent)
      .map((f) => ({
        name: f.name,
        delta: f.percent - before.factors.find((p) => p.name === f.name).percent,
      })),
  };
}
export function frequencies(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
export function mean(values) {
  return values.length
    ? Math.round((values.reduce((sum, n) => sum + n, 0) / values.length) * 10) / 10
    : null;
}
export function analytics(rows) {
  const reached = (row, status) => row.events.some((e) => e.status === status);
  const interviewed = (row) => row.rounds > 0 || reached(row, 'Interview');
  const submitted = (row) =>
    row.events.some((e) => !['Saved', 'Preparing', 'Withdrawn'].includes(e.status)) || interviewed(row);
  const active = rows.filter((a) => !['Offer', 'Rejected', 'Withdrawn'].includes(a.status));
  const scored = rows.filter((a) => Number.isFinite(a.analysis?.score));
  const best = scored.slice().sort((a, b) => b.analysis.score - a.analysis.score)[0];
  const count = (fn) => rows.filter(fn).length;
  const submittedCount = count(submitted),
    offers = count((a) => reached(a, 'Offer')),
    interviews = count(interviewed);
  const rate = (n) => (submittedCount ? Math.round((100 * n) / submittedCount) : 0);
  return {
    total: rows.length,
    active: active.length,
    submitted: submittedCount,
    shortlisted: count((a) => reached(a, 'Shortlisted')),
    interviews,
    offers,
    rejected: count((a) => reached(a, 'Rejected')),
    average: mean(scored.map((a) => a.analysis.score)),
    best: best ? best.job.title + ' · ' + best.job.company : null,
    statuses: frequencies(rows.map((a) => a.status)),
    companies: frequencies(rows.map((a) => a.job.company)),
    roles: frequencies(rows.map((a) => a.job.title)),
    months: frequencies(rows.map((a) => a.created_at.slice(0, 7))).sort(),
    gaps: frequencies(scored.flatMap((a) => a.analysis.missing)),
    skills: frequencies(scored.flatMap((a) => a.analysis.required || [])),
    scores: scored.map((a) => [a.job.company + ' · ' + a.job.title, a.analysis.score]),
    conversions: [
      ['Interview', rate(interviews)],
      ['Offer', rate(offers)],
    ],
  };
}
