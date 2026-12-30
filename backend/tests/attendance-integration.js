// Uses the portal's real JWT middleware and router with a disposable local SQL transport.
const isolated = require('./attendance-db');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken'),
  express = require('express');
isolated(async (pool) => {
  const { defaults, plus } = await import('../attendance/engine.mjs');
  const sql = async (...a) => (await pool.query(...a)).rows;
  const key = randomUUID();
  const supabase = {
    from(table) {
      assert(['users', 'students', 'faculty'].includes(table));
      return {
        select: (cols) => ({
          eq: (col, id) => ({
            maybeSingle: async () => ({
              data: (
                await sql('select ' + cols + ' from public.' + table + ' where ' + col + '=$1', [id])
              )[0],
            }),
          }),
        }),
      };
    },
    async rpc(name, { actor_id, args }) {
      assert(['attendance_read', 'attendance_write'].includes(name));
      try {
        return (await sql('select public.' + name + '($1,$2) data', [actor_id, args]))[0];
      } catch (error) {
        if (!['P0001', '23505', '42501', '23514'].includes(error.code)) console.error(error);
        return { error };
      }
    },
  };
  for (const [p, exports] of [
    ['../config/jwt', { JWT_SECRET: key }],
    ['../db/supabase', { supabase }],
  ]) {
    require.cache[require.resolve(p)] = { exports, loaded: true };
  }
  const { authMiddleware } = require('../middleware/auth');
  const app = express();
  // Establish connections in small groups, then release all 400 requests together before JWT verification.
  let start = 0;
  const waiting = [];
  app.use((req, res, next) => {
    if (!req.headers['x-load-test']) return next();
    waiting.push(next);
    if (waiting.length === 400) {
      start = performance.now();
      waiting.forEach((run) => run());
    }
  });
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/attendance', require('../routes/attendance')({ authMiddleware, supabase }));
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', 2048, () => resolve(srv));
  });
  try {
    const ids = Array.from({ length: 404 }, () => randomUUID());
    const [admin, hod, teacher, other, ari, ben] = ids;
    const tokens = new Map(ids.map((id) => [id, jwt.sign({ id }, key, { expiresIn: '10m' })]));
    const batch = '2025-2029',
      section = 'CSE-A';
    await sql(
      "insert into users(id,email,role,password_hash) select id,i||'@test.invalid',case when i=1 then 'admin' when i<=4 then 'faculty' else 'student' end,'test' from unnest($1::uuid[]) with ordinality a(id,i)",
      [ids],
    );
    await sql(
      "insert into faculty(user_id,name,department,advising_class,advising_batch,is_hod) values($1,'Head','CSE',null,null,true),($2,'Teacher','CSE','CSE-A',$4,false),($3,'Other','ECE',null,null,true)",
      [hod, teacher, other, batch],
    );
    await sql(
      "insert into students(user_id,name,roll_no,reg_no,class,batch) select id,'Student '||i,'DEMO'||i,'TEST'||i,case when i<=2 then 'CSE-A' else 'CSE-B' end,$2 from unnest($1::uuid[]) with ordinality a(id,i)",
      [ids.slice(4), batch],
    );
    const call = async (uid, action, body = {}, status = 200, load = false) => {
      const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/attendance/' + action, {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + tokens.get(uid),
          ...(load ? { 'x-load-test': '1' } : {}),
        },
        body: JSON.stringify(body),
      });
      const value = res.headers.get('content-type')?.includes('json')
        ? await res.json()
        : Buffer.from(await res.arrayBuffer());
      if (res.status !== status)
        throw Error(
          action + ' expected ' + status + ' got ' + res.status + ' ' + JSON.stringify(value).slice(0, 200),
        );
      return value;
    };
    await call(null, 'context', {}, 401);
    await call(other, 'context', {}, 403);
    const policy = {
      ...defaults,
      starts: '2025-07-01',
      ends: '2025-12-31',
      batch,
      semester: 1,
      year: '2025-2026',
    };
    await call(hod, 'term', policy, 403);
    const term = (await call(admin, 'term', policy)).id;
    assert.equal((await call(teacher, 'context')).terms.length, 1);
    const history = () => call(ari, 'history', { term, student: ari });
    assert.equal((await history()).percent, null);
    await call(ari, 'history', { term, student: ben }, 403);
    await call(teacher, 'history', { term, student: ids[6] }, 403);
    await call(hod, 'summary', { term, department: 'ECE' }, 403);
    await call(teacher, 'summary', { term, section: 'CSE-B' }, 403);
    await call(ari, 'summary', { term }, 403);
    await call(teacher, 'report', { term }, 403);
    for (const [actor_id, args] of [
      [ari, { term, student: ben }],
      [teacher, { term, section: 'CSE-B' }],
      [other, { term }],
    ]) {
      assert.equal((await supabase.rpc('attendance_read', { actor_id, args })).error.code, '42501');
    }
    assert.equal(
      (
        await sql(
          "select has_function_privilege('authenticated','public.attendance_read(uuid,jsonb)','execute') ok",
        )
      )[0].ok,
      false,
    );
    console.log('JWT, department, class, student, zero baseline and database grants OK');
    const date = '2025-07-01',
      entries = [
        { id: ari, status: 'absent' },
        { id: ben, status: 'present' },
      ];
    const base = { term, section, date, entries, version: 0 };
    await call(ari, 'submit', base, 403);
    await call(admin, 'calendar', { term, date, kind: 'holiday' });
    await call(teacher, 'submit', base, 409);
    await call(teacher, 'submit', { ...base, date: '2025-07-05' }, 409);
    await call(admin, 'calendar', { term, date: '2025-07-05', kind: 'saturday' });
    assert((await call(teacher, 'day', { term, section, date: '2025-07-05' })).eligible);
    await call(admin, 'calendar', { term, date, kind: 'exam' });
    await call(teacher, 'draft', { ...base, entries: [entries[0], { id: ben, status: 'pending' }] });
    assert.equal((await history()).completed, 0);
    assert.equal((await sql('select * from notifications')).length, 0);
    await sql(
      "alter table notifications add constraint simulate_failure check(type<>'attendance') not valid",
    );
    const final = { ...base, version: 1 };
    await call(teacher, 'submit', final, 400);
    assert.equal((await history()).completed, 0);
    assert.equal((await sql('select * from attendance.events')).length, 0);
    await sql('alter table notifications drop constraint simulate_failure');
    const duplicates = await Promise.allSettled([
      call(teacher, 'submit', final),
      call(teacher, 'submit', final),
    ]);
    assert.equal(duplicates.filter((v) => v.status === 'fulfilled').length, 1);
    assert.match(duplicates.find((v) => v.status === 'rejected').reason.message, /got 409/);
    await call(admin, 'calendar', { term, date, kind: 'holiday' }, 409);
    assert.equal((await history()).percent, 0);
    const notices = await sql("select * from notifications where type='attendance'");
    assert.equal(notices.length, 1);
    assert.equal(notices[0].recipient_id, ari);
    assert(!notices[0].is_read);
    assert.match(notices[0].message, /CSE-A.*Teacher.*1 counted absences.*0.00%/);
    console.log('Calendar, drafts, atomic notification failure, retry, concurrent submission OK');
    let d = date;
    for (let i = 2; i <= 14; i++) {
      do {
        d = plus(d, 1);
      } while ([0, 6].includes(new Date(d).getUTCDay()));
      await call(teacher, 'submit', { ...base, date: d });
      const recipients = await sql(
        'select recipient from attendance.events where threshold=$1 and delivered_at is not null',
        [i],
      );
      assert.deepEqual(
        recipients.map((r) => r.recipient).sort(),
        ([8, 10, 11, 13, 14].includes(i)
          ? [ari, ...(i > 10 ? [teacher] : []), ...(i === 14 ? [hod, admin] : [])]
          : []
        ).sort(),
      );
    }
    await call(teacher, 'submit', { ...base, date: d }, 409);
    assert.equal((await sql("select * from attendance.events where kind='absence'")).length, 14);
    assert.equal((await history()).projection, 88.33);
    const params = { term, quick: 'Extended leave' };
    const summary = await call(hod, 'summary', params);
    assert.deepEqual(
      summary.rows.map((s) => s.id),
      [ari],
    );
    assert.equal(summary.rows[0].excess, 1);
    assert.equal((await call(hod, 'summary', { term, page: 2 })).rows.length, 25);
    for (const format of ['pdf', 'xlsx', 'csv']) {
      const buf = await call(hod, 'report', { ...params, format, report: 'Semester' });
      if (format === 'pdf') {
        assert.equal(buf.subarray(0, 4).toString(), '%PDF');
        const parser = new (require('pdf-parse').PDFParse)({ data: new Uint8Array(buf) });
        const { text } = await parser.getText();
        await parser.destroy();
        assert(text.includes('TEST1'));
        assert(!text.includes('TEST2'));
      }
      if (format === 'csv') {
        assert(buf.includes('TEST1'));
        assert(!buf.includes('TEST2'));
      }
      if (format === 'xlsx') {
        const book = new (require('exceljs').Workbook)();
        await book.xlsx.load(buf);
        const data = JSON.stringify(book.worksheets[0].getSheetValues());
        assert(data.includes('TEST1'));
        assert(!data.includes('TEST2'));
      }
    }
    console.log('8/10/11/13/14 alerts, no duplicates, pagination and filtered PDF, Excel, CSV OK');
    const reason = 'Rechecked classroom register';
    await call(teacher, 'request', { ...final, version: 2, reason });
    await call(teacher, 'correct', { ...final, version: 2, reason }, 403);
    await call(hod, 'correct', {
      ...final,
      version: 2,
      reason,
      entries: [{ id: ari, status: 'present' }, entries[1]],
    });
    assert.equal((await history()).percent, 7.14);
    assert.equal((await history()).level, 4);
    await sql(
      "insert into od_applications(student_id,student_name,roll_no,section,batch,event,institution,venue,starts,ends,status,proof) values($1,'Synthetic','DEMO1','CSE-A',$2,'Event','Test','Here',$3,$3,'Approved','sample')",
      [ari, batch, d],
    );
    assert((await call(hod, 'summary', { term })).sheets.some((s) => s.day === d && s.reconcile));
    assert((await call(hod, 'day', { term, date: d, section })).rows[0].reconcile);
    await call(hod, 'correct', { ...final, date: d, reason }, 409);
    await call(hod, 'correct', {
      ...final,
      date: d,
      reason,
      entries: [{ id: ari, status: 'od' }, entries[1]],
    });
    assert(!(await call(hod, 'summary', { term })).sheets.some((s) => s.reconcile));
    const result = await history();
    assert.equal(result.od, 1);
    assert.equal(result.absent, 12);
    assert.equal(result.percent, 14.29);
    console.log('Correction request, review and late OD reconciliation OK');
    // Dense synthetic fixture for summary, export and history timing. Only in this disposable cluster.
    await sql(
      `insert into attendance.sheets(term,section,day,submitted,submitted_at)
   select $1,'CSE-B',d,true,now() from generate_series(date '2025-07-01',date '2025-12-31',interval '1 day') d
   where extract(isodow from d)<=5 order by d limit 120`,
      [term],
    );
    await sql(`insert into attendance.marks(sheet,term,day,student,status)
   select h.id,h.term,h.day,s.user_id,case when (s.id+extract(doy from h.day)::int)%12=0 then 'absent' else 'present' end
   from attendance.sheets h cross join students s where h.section=s.class and s.class='CSE-B'`);
    await sql('analyze attendance.marks');
    const begin = performance.now();
    const dense = await call(hod, 'summary', { term });
    assert.equal(dense.totals.completed, 398 * 120 + 28);
    const summaryTime = performance.now();
    const csv = await call(hod, 'report', { term, report: 'Department-wide', format: 'csv' });
    assert(csv.includes('TEST400'));
    console.log(
      '400 students, 47,788 final marks, summary ms',
      Math.round(summaryTime - begin),
      'CSV ms',
      Math.round(performance.now() - summaryTime),
    );
    const latencies = await Promise.all(
      ids.slice(4).map(async (student, i) => {
        await new Promise((r) => setTimeout(r, Math.floor(i / 15) * 70));
        const h = await call(student, 'history', { term, student }, 200, true);
        assert.equal(h.student.id, student);
        assert.equal(h.completed, [ari, ben].includes(student) ? 14 : 120);
        return performance.now() - start;
      }),
    );
    latencies.sort((a, b) => a - b);
    console.log(
      '400 concurrent authenticated history reads, all successful, ms',
      JSON.stringify({
        total: Math.round(performance.now() - start),
        median: Math.round(latencies[199]),
        p95: Math.round(latencies[379]),
        p99: Math.round(latencies[395]),
      }),
    );
  } finally {
    server.close();
    server.closeAllConnections();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
