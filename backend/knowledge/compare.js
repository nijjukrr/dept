// LocalGPT-style ablations on fixed, fictional pages. No production data or writes.
const { pages, cases } = require('./evaluate');
const { validate } = require('./config');
const { index } = require('./indexing');
const { pipeline } = require('./pipeline');
const worker = require('./worker');
const variants = {
  baseline: {},
  cross: { reranker: 'ms-marco-MiniLM-L-6-v2' },
  context: { enrich: true },
  pruned: { prune: true },
  decomposed: { decompose: true },
  sentences: { multi: true },
  late: { late: true },
  verified: { verify: true, verification: 'qwen2.5:0.5b' },
  small: { generation: 'qwen2.5:0.5b' },
  alternative: { embedding: 'all-minilm:33m' },
  lance: { store: 'lance' },
};
const round = (x) => Math.round(1000 * x) / 1000;
async function compare(label) {
  const c = validate(variants[label]);
  const rows = await index(
    pages.map((body, id) => ({ body, id, page: id + 1, heading: '' })),
    c
  );
  let correct = 0,
    relevant = 0,
    unsupported = 0,
    cited = 0,
    grounded = 0,
    failures = 0,
    precision = 0,
    recall = 0,
    context = 0,
    verification = 0,
    judged = 0,
    abstained = 0,
    verified = 0;
  const times = [],
    first = [],
    misses = [];
  for (const [i, [question, ...gold]] of cases.entries()) {
    const start = performance.now();
    let firstMs;
    try {
      const r = await pipeline({
        question,
        rows,
        c,
        onToken: () => {
          firstMs ??= performance.now() - start;
        },
      });
      if (r.diagnostics.steps.some((d) => d.fallbacks.length)) throw Error('Unexpected fallback');
      const ids = r.sources.map((s) => s.id);
      const top = [
        ...new Set(
          r.diagnostics.steps.flatMap((d) => d.candidates.slice(0, 3).map((x) => x.chunk))
        ),
      ];
      const matches = gold.filter((g) => top.includes(g)).length;
      if (gold.length) {
        if (matches === gold.length) relevant++;
        precision += matches / (top.length || 1);
        recall += matches / gold.length;
        context += matches / Math.max(1, top.length + gold.length - matches);
      }
      if (!ids.length) {
        unsupported++;
        if (!gold.length) abstained++;
      }
      if (ids.length && ids.every((g) => gold.includes(g))) cited++;
      if (
        ids.length &&
        r.answer
          .split(/\n/)
          .filter(Boolean)
          .every((line) => {
            const match = line.match(/^\[(\d+)\] (.+)$/);
            return match
              ? r.sources[Number(match[1]) - 1]?.body.includes(match[2])
              : ids.some((g) => pages[g].includes(line));
          })
      )
        grounded++;
      const exact = ids.length === gold.length && gold.every((g) => ids.includes(g));
      if (exact) correct++;
      else misses.push(i + 1);
      if (c.verify && r.diagnostics.steps[0]?.judged) {
        judged++;
        if (r.diagnostics.status === 'Verified') verified++;
        const proposed = r.diagnostics.steps[0].proposed;
        const right = proposed.length === gold.length && gold.every((g) => proposed.includes(g));
        if ((r.diagnostics.status === 'Verified') === right) verification++;
      }
    } catch (e) {
      failures++;
      console.error(label, i + 1, e.message);
    }
    times.push(performance.now() - start);
    if (firstMs != null) first.push(firstMs);
  }
  const mean = (a) => (a.length ? round(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return {
    label,
    model: c.embedding,
    generation: c.generation,
    reranker: c.reranker,
    ai: true,
    rerank: true,
    correct,
    unsupported,
    abstained,
    cited,
    grounded,
    relevant,
    failures,
    misses,
    precision: round(precision / 23),
    recall: round(recall / 23),
    context: round(context / 23),
    verification,
    judged,
    verified,
    ms: mean(times),
    firstMs: mean(first),
    firstCount: first.length,
    peakNodeMB: round(process.resourceUsage().maxRSS / 1024),
  };
}
async function main() {
  const labels = process.argv.slice(2);
  for (const k of labels.length ? labels : Object.keys(variants)) {
    if (!Object.hasOwn(variants, k)) throw Error('Unknown variant');
    const result = await compare(k);
    console.log(JSON.stringify(result));
    if (result.failures) process.exitCode = 1;
  }
}
if (require.main === module)
  main()
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(worker.stop);
module.exports = { variants, compare };
