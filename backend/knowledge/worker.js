const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const readline = require('node:readline');
const local = path.resolve(
  __dirname,
  '../../scratch/knowledge-py',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'
);
let current,
  idle,
  pending = 0,
  chain = Promise.resolve();
function stop() {
  clearTimeout(idle);
  current?.child.kill();
  current = null;
}
function request(data) {
  clearTimeout(idle);
  if (!current) {
    const env = { HF_HUB_OFFLINE: '1', TOKENIZERS_PARALLELISM: 'false', DO_NOT_TRACK: '1' };
    for (const k of ['PATH', 'SystemRoot', 'TEMP', 'TMP', 'KNOWLEDGE_MODELS'])
      if (process.env[k]) env[k] = process.env[k];
    const child = spawn(
      process.env.KNOWLEDGE_PYTHON || (fs.existsSync(local) ? local : 'python'),
      ['-I', path.join(__dirname, 'worker.py')],
      { env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }
    );
    const lines = readline.createInterface({ input: child.stdout });
    current = { child, lines };
    child.on('close', () => {
      if (current?.child === child) current = null;
    });
    child.stdin.on('error', () => child.kill());
  }
  const { child, lines } = current;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      fail();
    }, 120000);
    function cleanup() {
      clearTimeout(timeout);
      lines.off('line', receive);
      child.off('error', fail);
      child.off('close', fail);
      idle = setTimeout(stop, 5000);
    }
    function fail() {
      cleanup();
      if (current?.child === child) current = null;
      reject(Error('Offline worker unavailable'));
    }
    function receive(line) {
      cleanup();
      try {
        const r = JSON.parse(line);
        if (r.error) throw Error(r.error);
        resolve(r.value);
      } catch (e) {
        reject(e);
      }
    }
    child.once('error', fail);
    child.once('close', fail);
    lines.once('line', receive);
    child.stdin.write(JSON.stringify(data) + '\n');
  });
}
// Serialize requests so a response cannot be routed to the wrong caller.
function run(data) {
  if (pending >= 8) return Promise.reject(Error('Offline worker busy'));
  pending++;
  const next = chain.then(() => request(data)).finally(() => pending--);
  chain = next.catch(() => {});
  return next;
}
module.exports = { run, stop };
