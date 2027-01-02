const worker = require('./worker');
const hosts = ['http://127.0.0.1:11434', 'http://127.0.0.1:11435'];
const generators = ['qwen3-vl:2b', 'qwen2.5:0.5b', 'qwen2.5:3b', 'qwen3:4b', 'qwen3:8b'];
const embeddings = ['all-minilm', 'all-minilm:33m', 'embeddinggemma'];
const defaults = {
  host: hosts[0],
  generation: generators[0],
  verification: generators[0],
  embedding: process.env.KNOWLEDGE_EMBED || embeddings[0],
  reranker: 'lightweight',
  router: 'rules',
  chunkSize: 680,
  overlap: 0,
  topK: 15,
  rerankK: 5,
  threshold: 0.25,
  context: 4096,
  temperature: 0,
  stream: true,
  ocr: 'tesseract',
  store: 'postgres',
  multi: false,
  late: false,
  verify: false,
  enrich: false,
  prune: false,
  decompose: false,
  memory: true,
  generate: true,
  rerank: true,
};
const choices = {
  host: hosts,
  generation: generators,
  verification: generators,
  embedding: embeddings,
  reranker: ['lightweight', 'ms-marco-MiniLM-L-6-v2'],
  router: ['rules', ...generators],
  ocr: ['tesseract', 'off'],
  store: ['postgres', 'lance'],
};
const ranges = {
  chunkSize: [256, 1400],
  overlap: [0, 128],
  topK: [2, 40],
  rerankK: [1, 10],
  threshold: [0, 1, 0.05],
  context: [2048, 16384, 1024],
  temperature: [0, 0.8, 0.05],
};
function validate(b) {
  const c = { ...defaults, ...b };
  const invalid = () => {
    throw Object.assign(
      Error('Check local models and retrieval limits. Final results cannot exceed candidates.'),
      { safe: 400 }
    );
  };
  for (const [k, v] of Object.entries(c)) {
    if (!Object.hasOwn(defaults, k)) invalid();
    if (Object.hasOwn(choices, k)) {
      if (!choices[k].includes(v)) invalid();
    } else if (Object.hasOwn(ranges, k)) {
      const [min, max, step = 1] = ranges[k];
      if (
        !Number.isFinite(v) ||
        v < min ||
        v > max ||
        Math.abs(v / step - Math.round(v / step)) > 1e-6
      )
        invalid();
    } else if (typeof v !== 'boolean') invalid();
  }
  if (c.rerankK > c.topK || c.overlap * 2 >= c.chunkSize) invalid();
  return c;
}
async function available(host) {
  if (!hosts.includes(host)) throw Object.assign(Error('Select a local host.'), { safe: 400 });
  const response = await fetch(host + '/api/tags', {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
  if (!response.ok) throw Error('Local models unavailable');
  const { models } = await response.json();
  return Object.fromEntries(
    models
      .filter((m) => !m.remote_host && !m.remote_model && !m.name.includes('cloud'))
      .map((m) => [m.name.replace(/:latest$/, ''), m.digest])
  );
}
async function status(host) {
  const [models, offline] = await Promise.all([
    available(host).catch(() => ({})),
    worker.run({ op: 'status' }).catch(() => ({})),
  ]);
  return {
    models: Object.keys(models).filter((m) => generators.includes(m) || embeddings.includes(m)),
    offline,
    choices,
    ranges,
  };
}
module.exports = { defaults, validate, available, status };
