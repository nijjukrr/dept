/** Run the pinned browser contracts against an authenticated disposable profile. */
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');

const ui = path.resolve(__dirname, '../../scratch/matcher/apps/frontend');
const portal = 'http://127.0.0.1:' + Number(process.env.MATCHER_PORT || 4187);

async function run() {
  const session = randomBytes(32).toString('hex');
  const post = async (action) => {
    const response = await fetch(portal + '/__matcher/' + action, {
      method: 'POST',
      headers: {
        origin: portal,
        'content-type': 'application/json',
        'x-inceptron': 'matcher',
        'x-demo-session': session,
      },
      body: JSON.stringify({ page: 'dashboard' }),
      redirect: 'error',
    });
    if (!response.ok) throw Error('Could not ' + action + ' the test workspace');
    return response.json();
  };
  try {
    const { url, ticket } = await post('launch');
    const res = await fetch(url + '/enter', {
      method: 'POST',
      headers: { origin: portal },
      body: new URLSearchParams({ ticket }),
      redirect: 'manual',
    });
    if (res.status !== 303) throw Error('No test session');
    const proc = spawn(
      process.execPath,
      [path.join(ui, 'node_modules/@playwright/test/cli.js'), 'test', '--config', __filename],
      {
        cwd: ui,
        stdio: 'inherit',
        env: {
          ...process.env,
          RM_TEST_ORIGIN: url,
          RM_TEST_SESSION: res.headers.get('set-cookie').split(';')[0],
        },
      }
    );
    const [code] = await once(proc, 'exit');
    process.exitCode = code ?? 1;
  } finally {
    await post('close');
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
} else {
  const [name, value] = process.env.RM_TEST_SESSION.split('=');
  module.exports = {
    testDir: path.join(ui, 'e2e'),
    outputDir: path.resolve(ui, '../../browser-results'),
    reporter: 'list',
    workers: 1,
    // Upstream only provides Darwin snapshots. Keep the interaction tests on all OSes.
    grepInvert:
      process.platform === 'darwin' ? undefined : /keeps (the Swiss look|its gutter and look)/,
    projects: [{ name: 'chromium' }],
    expect: { toHaveScreenshot: { stylePath: path.join(ui, 'e2e/screenshot.css') } },
    use: {
      channel: 'chrome',
      baseURL: process.env.RM_TEST_ORIGIN,
      reducedMotion: 'reduce',
      storageState: {
        cookies: [
          {
            name,
            value,
            path: '/',
            domain: '127.0.0.1',
            expires: -1,
            httpOnly: true,
            secure: false,
            sameSite: 'Strict',
          },
        ],
        origins: [],
      },
    },
  };
}
