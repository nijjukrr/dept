// Ephemeral, password-authenticated, loopback-only cluster. No environment database URL is read.
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { Pool } = require('pg');
async function isolated(test) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inceptron-test-'));
  const bin =
    process.env.PG_BIN || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '');
  const run = (name, ...args) =>
    execFileSync(path.join(bin, name), args, {
      cwd: dir,
      windowsHide: true,
      stdio: name === 'pg_ctl' ? 'ignore' : 'pipe',
    });
  const password = crypto.randomBytes(24).toString('hex'),
    port = crypto.randomInt(22000, 48000);
  const pool = new Pool({
    host: '127.0.0.1',
    port,
    database: 'postgres',
    user: 'attendance_test',
    password,
    max: 12,
  });
  let started = false;
  const file = (p) => fs.readFileSync(path.join(__dirname, '../db', p), 'utf8');
  try {
    fs.writeFileSync(path.join(dir, 'pass'), password, { mode: 0o600 });
    run(
      'initdb',
      '--auth=scram-sha-256',
      '--pwfile=pass',
      '-D',
      'data',
      '-U',
      'attendance_test',
      '--encoding=UTF8',
      '--locale=C',
    );
    run('pg_ctl', '-D', 'data', '-o', '-h 127.0.0.1 -p ' + port, '-l', 'postgres.log', '-w', 'start');
    started = true;
    await pool.query('create role anon; create role authenticated; create role service_role;');
    await pool.query(file('schema.sql'));
    for (const name of [
      '006_od_notifications_and_class_teacher',
      '009_od_applications',
      '012_portal_followup',
      '013_od_team',
      '014_attendance',
    ])
      await pool.query(file('migrations/' + name + '.sql'));
    console.log('Migrated empty cluster');
    await test(pool);
    await pool.query(file('rollback/014_attendance.sql'));
    console.log('Rollback OK');
  } finally {
    await pool.end();
    if (started) run('pg_ctl', '-D', 'data', '-m', 'fast', '-w', 'stop');
    if (path.dirname(dir) === path.resolve(os.tmpdir()) && path.basename(dir).startsWith('inceptron-test-'))
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
      } catch (e) {
        console.warn('Cleanup failed', e.message);
      }
  }
}
module.exports = isolated;
if (require.main === module)
  isolated(async () => {}).catch((e) => {
    console.error(e.message, e.where, e.stderr?.toString().slice(-400));
    process.exitCode = 1;
  });
