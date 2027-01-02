/** Verify desktop auth with synthetic identities. No portal credentials or database. */
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');
const test = require('node:test');

test('staff denial, owner isolation and revocation after an expired login', async (t) => {
  const request = global.fetch;
  const alice = randomUUID();
  const bob = randomUUID();
  const students = new Map([
    ['Bearer alice', alice],
    ['Bearer bob', bob],
  ]);
  const identity = 'http://127.0.0.1:5000/api/career/identity';
  t.mock.method(global, 'fetch', (url, options) => {
    if (url !== identity) return request(url, options);
    const token = options.headers.authorization;
    if (token === 'Bearer advisor') return Response.json({ id: alice, role: 'faculty' });
    const id = students.get(token);
    return id ? Response.json({ id, role: 'student' }) : new Response(null, { status: 401 });
  });
  process.env.MATCHER_PORT = '0';
  process.argv.push('--college');
  const server = require('../matcher/desktop.cjs');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const action = async (actor, op, payload = {}, expected = 200) => {
    const response = await request(origin + '/__matcher/' + op, {
      method: 'POST',
      headers: {
        origin,
        'x-inceptron': 'matcher',
        authorization: 'Bearer ' + actor,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, expected);
    return response.json();
  };
  try {
    await action('advisor', 'list', {}, 403);
    await action('unknown', 'list', { id: alice }, 403);
    const { ticket, url } = await action('alice', 'import', {
      master: {
        name: 'Test',
        original: 'Fictional test resume',
        data: { personalInfo: { name: 'Casey Example' } },
      },
    });
    const entry = await request(url + '/enter', {
      method: 'POST',
      headers: { origin },
      body: new URLSearchParams({ ticket }),
      redirect: 'manual',
    });
    assert.equal(entry.status, 303);
    const cookie = entry.headers.get('set-cookie').split(';')[0];
    const available = async () => {
      try {
        return (await request(url + '/api/v1/health', { headers: { cookie } })).ok;
      } catch {
        return false;
      }
    };
    assert.equal((await action('alice', 'list')).items.length, 1);
    assert.equal((await action('bob', 'list', { id: alice })).items.length, 0);
    await action('bob', 'close');
    assert.ok(await available());
    students.delete('Bearer alice');
    await action('alice', 'list', {}, 403);
    await action('alice', 'close');
    for (let i = 0; i < 20 && (await available()); i++) await sleep(200);
    assert.equal(await available(), false);
  } finally {
    await Promise.allSettled([action('alice', 'close'), action('bob', 'close')]);
    server.close();
  }
});
