// Fictional fixture. Gold references are zero-based page indices.
const { embed, rank, answer } = require('./rag');
const pages = [
  'Networks: Routing selects paths between networks. Routers forward packets.',
  'Networks: Switching connects devices on one local network. Switches forward frames.',
  'Databases: Normalization reduces redundancy. Primary keys identify rows.',
  'Databases: Transactions guarantee atomicity. Rollback reverses changes.',
  'Systems: Paging divides memory into fixed blocks. Scheduling allocates processor time.',
  'Systems: Deadlock occurs when processes wait indefinitely for resources.',
  'The networking lab opens Monday. Safety induction starts at nine.',
  'The database practical is on Friday. A lab notebook is mandatory.',
  'Algorithms: Binary search requires sorted data. Linear search checks items sequentially.',
  'Algorithms: Merge sort uses recursion. Insertion sort builds a sorted prefix.',
];
const cases = [
  ['What selects paths?', 0],
  ['What do routers forward?', 0],
  ['What do switches forward?', 1],
  ['What reduces redundancy?', 2],
  ['What identify rows?', 2],
  ['What guarantee atomicity?', 3],
  ['What reverses changes?', 3],
  ['What allocates processor time?', 4],
  ['When is the database practical?', 7],
  ['When is safety induction?', 6],
  ['What is routing?', 0],
  ['What is switching?', 1],
  ['Explain normalization', 2],
  ['Explain paging', 4],
  ['What is deadlock?', 5],
  ['Compare routing and switching', 0, 1],
  ['Compare binary and linear search', 8],
  ['Compare merge sort and insertion sort', 9],
  ['Explain routing and what routers forward', 0],
  ['What reduces redundancy and reverses changes?', 2, 3],
  ['What is scheduling and when does deadlock occur?', 4, 5],
  ['What requires sorted data and what uses recursion?', 8, 9],
  ['When is induction and which notebook is mandatory?', 6, 7],
  ['What is it?'],
  ['Which one?'],
  ['When is that?'],
  ['Who is the principal?'],
  ['What is the semester fee?'],
  ['When is the routing exam?'],
  ['What is the library password?'],
];
async function evaluate(model) {
  const vectors = await embed(pages, model);
  const rows = pages.map((body, i) => ({ id: i, body, heading: '', embedding: vectors[i] }));
  const reports = [];
  for (const rerank of [false, true]) {
    let correct = 0,
      relevant = 0,
      cited = 0,
      grounded = 0,
      unsupported = 0,
      failures = 0;
    const start = performance.now();
    for (const [i, [q, ...gold]] of cases.entries()) {
      try {
        const ranked = rank(q, rows, (await embed([q], model))[0], rerank);
        const result = await answer(q, ranked, !!process.env.KNOWLEDGE_EVAL_AI);
        const ids = result.sources.map((s) => s.id);
        if (gold.length && gold.every((g) => ranked.slice(0, 3).some((s) => s.id === g)))
          relevant++;
        if (!ids.length) unsupported++;
        if (ids.length && ids.every((g) => gold.includes(g))) cited++;
        if (ids.length && ids.every((g) => result.answer.includes(pages[g]))) grounded++;
        if (ids.length === gold.length && gold.every((g) => ids.includes(g))) correct++;
      } catch (e) {
        failures++;
        console.error(i, e.message);
      }
    }
    reports.push({
      model,
      rerank,
      ai: !!process.env.KNOWLEDGE_EVAL_AI,
      correct,
      unsupported,
      relevant,
      cited,
      grounded,
      failures,
      ms: +((performance.now() - start) / 30).toFixed(3),
    });
  }
  return reports;
}
async function main() {
  const report = [];
  for (const model of process.argv.slice(2)) report.push(...(await evaluate(model)));
  console.log(JSON.stringify(report, null, 2));
  if (process.env.KNOWLEDGE_RECORD === 'local' && report.length) {
    const url = new URL(process.env.KNOWLEDGE_DATABASE_URL);
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.search)
      throw Error('Local test database only');
    const client = new (require('pg').Client)({ connectionString: url.href });
    await client.connect();
    try {
      await client.query('insert into knowledge.evaluations(results) values($1)', [
        JSON.stringify(report),
      ]);
    } finally {
      await client.end();
    }
  }
}
module.exports = { pages, cases };
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
