const rag = require('./rag');
const worker = require('./worker');
const { available } = require('./config');
const { sentences } = require('./indexing');
const dot = (v, w) =>
  v?.length === w?.length && v ? v.reduce((s, x, i) => s + x * w[i], 0) : undefined;
const round = (n) => Number(n.toFixed(5));
function prune(r, q, c) {
  const list = sentences(r.body);
  const terms = rag.tokens(q);
  const scores = list.map(
    (s) => terms.filter((t) => rag.tokens(s).includes(t)).length / terms.length
  );
  // A supporting example must never survive on its own after its definition is removed.
  if (!scores.some((score) => score >= c.threshold)) return r;
  const selected = list
    .map((_, i) => i)
    .filter(
      (i) =>
        scores[i] >= c.threshold ||
        (/^(if|unless|except|for example|provided|where|otherwise|only|this|it)\b/i.test(list[i]) &&
          scores[i - 1] >= c.threshold) ||
        (/^(\w+\s+){0,4}(is|means|refers to)\b/i.test(list[i]) && scores[i + 1] >= c.threshold)
    );
  if (!selected.length || selected.length === list.length || list.some((s) => s.includes('|')))
    return r;
  const body = selected.map((i) => list[i]).join('\n');
  const words = rag.tokens(r.heading + ' ' + body);
  const hits = r.hit ?? terms.filter((term) => rag.tokens(r.body).includes(term));
  if (hits.some((t) => !words.includes(t))) return r;
  return { ...r, body, selected };
}
async function rerank(q, ranked, c, diag, run = worker.run) {
  if (!ranked.length || !c.rerank || c.reranker === 'lightweight') return ranked;
  try {
    const logits = await run({ op: 'rerank', q, texts: ranked.map((r) => r.body) });
    if (logits.length !== ranked.length || !logits.every(Number.isFinite)) throw Error();
    return ranked.map((r, i) => ({ ...r, cross: logits[i] })).sort((a, b) => b.cross - a.cross);
  } catch {
    diag.fallbacks.push('cross → lightweight');
    return ranked;
  }
}
async function retrieve(q, rows, c, focus = []) {
  const diag = {
    fallbacks: [],
    candidates: [],
    reranker: c.rerank ? c.reranker : 'off',
    store: c.store,
  };
  if (!rows.length || !rag.tokens(q).length || rag.unsafe.test(q)) return { ranked: [], diag };
  const revision = (await available(c.host).catch(() => ({})))[c.embedding];
  const usable = rows.map((r) =>
    revision &&
    r.model === c.embedding &&
    (!r.features?.revision || r.features.revision === revision)
      ? r
      : { ...r, embedding: null, features: {} }
  );
  const vector = usable.some((r) => r.embedding) ? (await rag.embed([q], c.embedding, c))[0] : null;
  if (!vector) diag.fallbacks.push('lexical only');
  let late, lance;
  const compatible = usable.filter((r) => vector && r.embedding?.length === vector.length);
  if (compatible.length && c.store === 'lance') {
    try {
      const scores = await worker.run({
        op: 'lance',
        vectors: compatible.map((r) => r.embedding),
        vector,
        limit: c.topK,
      });
      lance = new Map(compatible.map((r, i) => [r.id, scores[i] ?? 0]));
    } catch {
      diag.fallbacks.push('LanceDB → PostgreSQL');
    }
  }
  if (c.multi && !usable.some((r) => r.features?.sentenceVectors?.length))
    diag.fallbacks.push('sentence vectors unavailable');
  if (c.late && !usable.some((r) => r.features?.late))
    diag.fallbacks.push('late vectors unavailable');
  if (c.late && usable.some((r) => r.features?.late)) {
    try {
      late = (await worker.run({ op: 'late', texts: [q] }))[0];
    } catch {
      diag.fallbacks.push('late → standard');
    }
  }
  const scored = usable.map((r) => {
    const f = r.features || {};
    let similarity = lance?.get(r.id) ?? dot(vector, r.embedding) ?? 0;
    if (late && f.strategy === 'window-minilm-751bff37-v1')
      similarity = dot(late, f.late) ?? similarity;
    if (c.multi && f.sentenceVectors)
      for (const v of f.sentenceVectors) similarity = Math.max(similarity, dot(vector, v) ?? 0);
    return { ...r, similarity, ft: Number(r.ft || 0) + (focus.includes(r.doc) ? 0.05 : 0) };
  });
  const initial = rag.rank(q, scored, vector, c.rerank, c.topK);
  const sorted = await rerank(q, initial, c, diag);
  let ranked = sorted.slice(0, c.rerankK);
  if (c.prune) {
    try {
      ranked = ranked.map((r) => prune(r, q, c));
    } catch {
      diag.fallbacks.push('full context');
    }
  }
  diag.candidates = sorted.map((r) => ({
    chunk: r.id,
    dense: round(r.dense),
    retrieval: round(r.score),
    cross: r.cross == null ? null : round(r.cross),
    sentences: ranked.find((x) => x.id === r.id)?.selected || null,
  }));
  return { ranked, diag };
}
module.exports = { retrieve, rerank, prune };
