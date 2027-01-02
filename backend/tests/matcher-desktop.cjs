/* Run against a disposable local INCEPTRON desktop server, never a college account. */
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { createInterface } = require('node:readline');
const { setTimeout: sleep } = require('node:timers/promises');
const origin = 'http://127.0.0.1:' + Number(process.env.MATCHER_PORT || 4187);
const student = () => randomBytes(32).toString('hex');
const a = student(),
  b = student();
const master = {
  name: 'Studio check',
  original:
    'Ari Aster\nari@example.test\nSummary\nBuilt a responsive React testing dashboard.\nSkills\nReact, TypeScript, CSS\nProjects\nCampus charts\nTested dashboard components with JavaScript.',
  data: {
    personalInfo: { name: 'Ari Aster', email: 'ari@example.test' },
    summary: 'Built a responsive React testing dashboard.',
    additional: { technicalSkills: ['React', 'TypeScript', 'CSS'] },
    personalProjects: [
      { name: 'Campus charts', description: ['Tested dashboard components with JavaScript.'] },
    ],
  },
};
async function post(session, op, body = {}, status = 200) {
  const res = await fetch(origin + '/__matcher/' + op, {
    method: 'POST',
    redirect: 'error',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-inceptron': 'matcher',
      'x-demo-session': session,
    },
    body: JSON.stringify(body),
  });
  const result = await res.json();
  assert.equal(res.status, status, result.error);
  return result;
}
async function enter({ url, ticket }, status = 303) {
  const res = await fetch(url + '/enter', {
    method: 'POST',
    headers: { origin },
    body: new URLSearchParams({ ticket }),
    redirect: 'manual',
  });
  assert.equal(res.status, status);
  if (status !== 303) return;
  const cookie = res.headers.get('set-cookie').split(';')[0];
  return async (p, body, expected = 200, method = body ? 'PUT' : 'GET') => {
    const r = await fetch(url + '/api/v1/' + p, {
      method,
      headers: { cookie, origin: url, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    assert.equal(r.status, expected, 'Unexpected response for ' + p + ' ' + r.status);
    if (r.headers.get('content-type')?.startsWith('application/pdf'))
      return Buffer.from(await r.arrayBuffer());
    return r.json();
  };
}
async function testMcp() {
  const config = await post(a, 'pairing');
  const proc = spawn(config.command, config.args, {
    env: { ...process.env, ...config.env },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const timer = setTimeout(() => proc.kill(), 80000);
  const lines = createInterface({ input: proc.stdout })[Symbol.asyncIterator]();
  const send = (method, id, params = {}) =>
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  const receive = async () => {
    const line = await lines.next();
    assert.ok(!line.done, 'MCP stopped');
    const msg = JSON.parse(line.value);
    assert.ok(!msg.error);
    return msg.result;
  };
  try {
    send('initialize', 1, {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'integration-check', version: '1' },
    });
    assert.ok((await receive()).serverInfo);
    send('notifications/initialized');
    send('tools/list', 2);
    const tools = (await receive()).tools;
    assert.ok(tools.some((t) => t.name === 'tailor_and_verify'));
    send('tools/call', 3, { name: 'list_resumes', arguments: {} });
    assert.match(JSON.stringify(await receive()), /Studio check/);
    console.log('MCP initialized, listed ' + tools.length + ' tools and saw the paired master');
    const replay = await fetch(origin + '/__matcher/pair', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: config.env.MATCHER_PAIR }),
    });
    assert.equal(replay.status, 403);
  } finally {
    clearTimeout(timer);
    proc.stdin.end();
  }
}
async function check() {
  const tab = await post(a, 'import', { master });
  const api = await enter(tab);
  await enter(tab, 403);
  await api('config/llm-api-key', { provider: 'openai', model: 'example' }, 403);
  await api('config/llm-api-key', { provider: 'ollama', api_base: 'https://example.invalid' }, 403);
  const [copy] = (await post(a, 'list')).items;
  assert.ok(copy.master);
  await post(a, 'import', { master });
  assert.equal((await post(a, 'list')).items.length, 1);
  await api('config/language', { ui_language: 'fr', content_language: 'en' });
  const language = await api('config/language');
  assert.equal(language.ui_language, 'fr');
  const other = await enter(await post(b, 'launch', { page: 'dashboard' }));
  assert.equal((await post(b, 'list')).items.length, 0);
  assert.equal((await other('config/language')).ui_language, 'en');
  await post(b, 'pdf', { id: copy.id }, 400);
  await post(b, 'close');
  console.log(
    'One-time entry, duplicate prevention, isolated languages, records and PDF access passed'
  );
  await testMcp();
  if (process.env.MATCHER_QUEUE) {
    const job = {
      title: 'Frontend intern',
      company: 'Orbit Grove',
      description:
        'Build responsive React dashboards using TypeScript, CSS and JavaScript. Test dashboard components and document the project.',
    };
    const queued = await post(a, 'queue', { master, job });
    assert.ok(queued.ticket);
    for (let i = 0; i < 180; i++) {
      const [item] = await api('jobs/queue');
      if (i === 0 || i % 15 === 0) console.log('Queue status', item.status);
      if (item.status === 'failed') throw Error('Worker failed: ' + item.error);
      if (item.tailored_resume_id) {
        assert.notEqual(item.tailored_resume_id, copy.id);
        const { columns } = await api('applications');
        assert.equal(columns.applied.length, 0);
        assert.ok(columns.saved.some((card) => card.resume_id === item.tailored_resume_id));
        const pdf = await post(a, 'pdf', { id: item.tailored_resume_id });
        assert.equal(Buffer.from(pdf.content, 'base64').subarray(0, 5).toString(), '%PDF-');
        console.log('Tailored copy, saved card, manual outcome and optimized PDF passed');
        if (process.env.MATCHER_WRITING) {
          const base = 'resumes/' + item.tailored_resume_id + '/';
          const content = (name) => api(base + 'generate-' + name, undefined, 200, 'POST');
          const score = await api(base + 'ats-score', undefined, 200, 'POST');
          assert.deepEqual(await api(base + 'ats-score'), score);
          console.log('ATS score recalculation persisted');
          const letter = await content('cover-letter');
          assert.ok(letter.content.trim().length > 40);
          const file = await api(base + 'cover-letter/pdf');
          assert.equal(file.subarray(0, 5).toString(), '%PDF-');
          console.log('Cover letter generation and PDF passed');
          const outreach = await content('outreach');
          assert.ok(outreach.content.trim().length > 20);
          console.log('Outreach generation passed');
          const prep = await content('interview-prep');
          assert.ok(prep.interview_prep);
          const { data } = await api('resumes?resume_id=' + item.tailored_resume_id);
          assert.equal(data.parent_id, copy.id);
          assert.equal(data.cover_letter, letter.content);
          assert.equal(data.outreach_message, outreach.content);
          assert.deepEqual(data.interview_prep, prep.interview_prep);
          console.log('Interview prep and persisted writing checks passed');
        }
        return;
      }
      await sleep(3000);
    }
    throw Error('Background worker timed out');
  }
}
check().finally(async () => {
  await post(a, 'close');
  await post(b, 'close');
});
