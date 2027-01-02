/** Pair the official stdio MCP server with exactly one live desktop profile. */
const { spawn } = require('node:child_process');
const path = require('node:path');
async function start() {
  const port = Number(process.env.MATCHER_PORT);
  if (!Number.isInteger(port) || !process.env.MATCHER_PAIR)
    throw Error('Pair through Resume Matcher first.');
  const res = await fetch('http://127.0.0.1:' + port + '/__matcher/pair', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: process.env.MATCHER_PAIR }),
    redirect: 'error',
  });
  if (!res.ok) throw Error('This pairing has expired.');
  const { data, print, origin } = await res.json();
  const work = path.resolve(__dirname, '../../scratch/matcher');
  const env = {
    DATA_DIR: data,
    MATCHER_PRINT: print,
    FRONTEND_BASE_URL: origin,
    PYTHONUTF8: '1',
    LLM_PROVIDER: 'agent',
  };
  for (const k of [
    'PATH',
    'SystemRoot',
    'ComSpec',
    'TEMP',
    'TMP',
    'USERPROFILE',
    'HOME',
    'LOCALAPPDATA',
    'PROGRAMFILES',
    'WINDIR',
  ])
    if (process.env[k]) env[k] = process.env[k];
  const python = path.join(
    work,
    process.platform === 'win32' ? 'venv/Scripts/python.exe' : 'venv/bin/python'
  );
  const child = spawn(python, ['-B', path.join(__dirname, 'engine.py'), '--mcp'], {
    stdio: 'inherit',
    env,
    cwd: path.join(work, 'apps/backend'),
  });
  const watch = setInterval(async () => {
    try {
      const ping = await fetch(origin + '/api/v1/health', {
        headers: { 'x-inceptron-print': print },
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
      });
      if (ping.ok) return;
    } catch {
      /* The desktop profile has been closed. */
    }
    child.kill();
  }, 5000);
  child.on('exit', (code) => {
    clearInterval(watch);
    process.exitCode = code || 0;
  });
}
start().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
