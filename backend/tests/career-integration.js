const isolated = require('./attendance-db');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const express = require('express');
const jwt = require('jsonwebtoken');
const { jsPDF } = require('jspdf');

isolated(async (pool) => {
  const sql = async (...args) => (await pool.query(...args)).rows;
  await sql(fs.readFileSync(require.resolve('../db/migrations/015_career.sql'), 'utf8'));
  await sql(fs.readFileSync(require.resolve('../db/migrations/016_personal_career.sql'), 'utf8'));
  await sql(fs.readFileSync(require.resolve('../db/migrations/017_resume_studio.sql'), 'utf8'));
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const [access] = await sql(
      "select has_function_privilege($1,'public.career_action(uuid,jsonb)','EXECUTE') allowed",
      [role],
    );
    assert.equal(access.allowed, role === 'service_role');
    const [studio] = await sql(
      "select has_function_privilege($1,'public.career_studio(uuid,jsonb)','EXECUTE') allowed",
      [role],
    );
    assert.equal(studio.allowed, role === 'service_role');
  }
  const secret = randomUUID();
  const ids = Array.from({ length: 7 }, () => randomUUID());
  const [a, b, advisor, head, other, unassigned, admin] = ids;
  await sql(
    "insert into users(id,email,password_hash,role) select id,n||'@fiction.invalid','none',case when n<3 then 'student' when n=7 then 'admin' else 'faculty' end from unnest($1::uuid[]) with ordinality s(id,n)",
    [ids],
  );
  await sql(
    "insert into students(user_id,roll_no,name,class,batch) values ($1,'FAKE1','A','CSE-A','2026'),($2,'FAKE2','B','CSE-B','2026')",
    [a, b],
  );
  await sql(
    "insert into faculty(user_id,name,department,advising_class,advising_batch,is_hod) values($1,'Advisor','CSE','CSE-A','2026',false),($2,'Head','CSE',null,null,true),($3,'Other','ECE',null,null,true),($4,'Free','CSE',null,null,false)",
    [advisor, head, other, unassigned],
  );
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
      assert.ok(['career_action', 'career_studio'].includes(name));
      try {
        return (await sql('select public.' + name + '($1,$2) data', [actor_id, args]))[0];
      } catch (error) {
        if (!['23503', '23505', 'P0001'].includes(error.code)) console.error(error);
        return { error };
      }
    },
  };
  for (const [path, value] of [
    ['../config/jwt', { JWT_SECRET: secret }],
    ['../db/supabase', { supabase }],
  ]) {
    require.cache[require.resolve(path)] = { exports: value, loaded: true };
  }
  const { authMiddleware } = require('../middleware/auth');
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/career', require('../routes/career')({ authMiddleware, supabase }));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const call = async (id, op, body = {}, status = 200) => {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/career/' + op, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(id ? { Authorization: 'Bearer ' + jwt.sign({ id }, secret) } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, op + ' ' + JSON.stringify(data).slice(0, 120));
    return data;
  };
  try {
    await call(null, 'list', {}, 401);
    await call(null, 'identity', {}, 401);
    await call(advisor, 'identity', {}, 403);
    await call(head, 'identity', {}, 403);
    assert.deepEqual(await call(a, 'identity', { id: b }), {id: a, role: 'student'});
    await call(a, 'placement', {}, 403);
    await call(advisor, 'list', {}, 403);
    await call(unassigned, 'placement', {}, 403);
    await call(other, 'placement', {}, 403);
    const text =
      'Skills\nSQL Python Git\nProjects\nData reports in Python and SQL\nEducation\nComputer Science';
    const file = {
      filename: 'resume.txt',
      name: 'First',
      mime: 'text/plain',
      content: Buffer.from(text).toString('base64'),
    };
    const first = (await call(a, 'upload', file)).id;
    await call(a, 'upload', file, 409);
    const draft = { resume_id: first, revision: 0, document: { letter: 'private fictional letter' } };
    await call(a, 'studioSave', draft);
    await call(a, 'studioSave', draft, 409);
    assert.deepEqual((await call(a, 'studio', { resume_id: first })).document, draft.document);
    await call(b, 'studio', { resume_id: first }, 404);
    await call(b, 'studioSave', draft, 404);
    await call(head, 'studio', { resume_id: first }, 403);
    await call(a, 'studioSave', {
      revision: 0,
      document: { provider: 'ollama', model: 'local', pause: 0, tone: 'Warm', language: 'English' },
    });
    assert.equal((await call(b, 'studio')).document, null);
    const { zipSync, strToU8 } = require('fflate');
    const word = {
      name: 'Sample Word',
      filename: 'sample.docx',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      content: Buffer.from(
        zipSync({
          'word/document.xml': strToU8('<w:document><w:p><w:t>' + text + '</w:t></w:p></w:document>'),
        }),
      ).toString('base64'),
    };
    const doc = (await call(a, 'upload', word)).id;
    assert.equal((await call(a, 'preview', { resume_id: doc })).extracted, text);
    await call(a, 'delete', { resume_id: doc });
    await call(a, 'upload', { ...word, content: file.content }, 400);
    const pdf = new jsPDF();
    pdf.text(
      [
        'Skills',
        'React JavaScript CSS',
        'Projects',
        'React components for accessible dashboards',
        'Education',
        'Computer science',
      ],
      20,
      20,
    );
    const second = (
      await call(a, 'upload', {
        name: 'Web',
        filename: 'web.pdf',
        mime: 'application/pdf',
        content: Buffer.from(pdf.output('arraybuffer')).toString('base64'),
      })
    ).id;
    const temp = (await call(a, 'upload', { ...file, name: 'Unused' })).id;
    await call(a, 'default', { resume_id: second });
    await call(a, 'delete', { resume_id: temp });
    assert.equal((await call(a, 'list')).resumes.find((r) => r.is_default).id, second);
    assert.equal((await call(a, 'file', { resume_id: first })).content.replace(/\s/g, ''), file.content);
    for (const op of ['file', 'delete', 'default']) await call(b, op, { resume_id: first }, 404);
    await call(advisor, 'file', { resume_id: first }, 403);
    await call(head, 'text', { resume_id: first }, 403);
    const job = {
      company: 'Example',
      title: 'Frontend developer',
      description: 'Build accessible dashboards using React and JavaScript, CSS and testing.',
      notes: 'SECRET_PRIVATE',
    };
    const payload = { job, resume_id: second, compare_id: first };
    const origin = {
      source: 'WhatsApp',
      original: 'Original forwarded posting',
      state: 'Text',
      confirmed: true,
    };
    await call(a, 'save', { ...payload, origin: { ...origin, confirmed: false } }, 400);
    await call(b, 'analyze', payload, 404);
    await call(a, 'save', { ...payload, score: 100 }, 400);
    await call(a, 'save', { ...payload, job: { ...job, link: 'javascript:alert(1)' } }, 400);
    const preview = await call(a, 'analyze', payload);
    assert(preview.comparison.delta < 0);
    const { id: app_id } = await call(a, 'save', { ...payload, origin });
    await call(a, 'save', { ...payload, job: { ...job, company: '  EXAMPLE ' } }, 409);
    await Promise.all([1, 2].map(() => call(a, 'save', { ...payload, app_id })));
    const saved = await call(a, 'list');
    assert.equal(saved.analyses.length, 2);
    assert.deepEqual(saved.applications[0].analysis, preview.results[0].result);
    assert.equal(saved.stats.average, preview.results[0].result.score);
    assert(!JSON.stringify(saved).includes(file.content));
    await call(a, 'delete', { resume_id: first }, 409);
    const own = (await call(b, 'upload', file)).id;
    await call(b, 'save', { job, resume_id: own, app_id }, 404);
    await call(b, 'studio', { resume_id: own, app_id }, 404);
    await call(b, 'studioSave', { ...draft, resume_id: own, app_id }, 404);
    await call(a, 'studioSave', { ...draft, app_id });
    assert.equal((await call(a, 'studio', { resume_id: first, app_id })).revision, 1);
    assert.equal((await call(a, 'studio', { resume_id: second, app_id })).revision, 0);
    assert(!JSON.stringify(saved).includes(draft.document.letter));
    await call(a, 'studioSave', { ...draft, owner: b }, 400);
    await call(a, 'studioSave', { revision: 1, document: { provider: 'remote', model: 'cloud' } }, 400);
    await call(b, 'status', { app_id, status: 'Offer', confirmed: true }, 404);
    await call(a, 'status', { app_id, status: 'Offer' }, 400);
    assert.equal(saved.applications[0].origin.original, origin.original);
    assert.equal(saved.applications[0].analysis_id, saved.analyses.find((x) => x.resume_id === second).id);
    await call(b, 'preview', { resume_id: first }, 404);
    assert.equal((await call(a, 'preview', { resume_id: first })).extracted, text);
    await call(b, 'reminders', { app_id, reminders: { practice: '2031-05-04' } }, 404);
    await call(a, 'reminders', { app_id, reminders: { practice: '2031-02-29' } }, 400);
    await call(a, 'reminders', { app_id, reminders: { practice: '2031-05-04' } });
    assert.equal((await call(a, 'list')).applications[0].reminders.practice, '2031-05-04');
    await call(b, 'evaluate', { ids: [app_id], resume_id: own }, 404);
    await call(a, 'evaluate', { ids: [app_id], resume_id: own }, 404);
    await call(a, 'evaluate', { ids: [app_id], resume_id: first, result: 100 }, 400);
    await call(a, 'evaluate', { ids: [app_id, app_id], resume_id: first }, 400);
    await call(a, 'evaluate', { ids: Array.from({ length: 21 }, () => randomUUID()), resume_id: first }, 400);
    const evaluation = await call(a, 'evaluate', { ids: [app_id], resume_id: first });
    assert.equal(evaluation.rows[0].result.score, preview.results[1].result.score);
    assert.equal((await call(a, 'list')).analyses.length, 2);
    await call(a, 'status', { app_id, status: 'Unknown' }, 400);
    for (const status of ['Preparing', 'Applied', 'Applied', 'Shortlisted', 'Interview', 'Offer'])
      await call(a, 'status', { app_id, status, confirmed: true, reason: 'Updated manually' });
    const details = {
      round: 'One',
      date: '2027-01-01',
      type: 'Remote',
      result: 'Scheduled',
      feedback: 'PRIVATE_ROUND',
    };
    await call(b, 'interview', { app_id, details }, 404);
    await call(a, 'interview', { app_id, details: { ...details, date: '2027-02-30' } }, 400);
    await call(a, 'interview', { app_id, details });
    const { interviews, events } = await call(a, 'list');
    assert.deepEqual(
      events.map((e) => e.status),
      ['Saved', 'Preparing', 'Applied', 'Shortlisted', 'Interview', 'Offer'],
    );
    await call(a, 'interview', {
      app_id,
      details: { ...details, result: 'Passed' },
      round_id: interviews[0].id,
    });
    assert.equal((await call(a, 'list')).interviews[0].details.result, 'Passed');
    assert.equal((await call(b, 'list')).applications.length, 0);
    await call(b, 'save', { job, resume_id: own });
    for (const id of [advisor, admin, head]) {
      await call(id, 'placement', {}, 403);
      await call(id, 'evaluate', { ids: [app_id], resume_id: first }, 403);
      await assert.rejects(sql('select public.career_action($1,$2)', [id, { op: 'placement' }]), /Forbidden/);
    }
    const failed = {
      ...payload,
      app_id,
      job: { ...job, title: 'QA', description: 'an an an an an an an an an' },
    };
    assert((await call(a, 'save', failed)).warning);
    assert.equal((await call(a, 'list')).stats.average, null);
    await call(a, 'save', {
      ...payload,
      app_id,
      job: { ...job, description: 'Develop real Python and SQL dashboards.' },
    });
    const edited = await call(a, 'list');
    assert.equal(edited.analyses.length, 4);
    assert.equal(edited.applications[0].origin.original, origin.original);
    assert(edited.activity.some((x) => x.details.previous?.description === job.description));
    assert(edited.activity.some((x) => x.kind === 'Round edited'));
    assert.equal((await call(b, 'list')).activity.length, 0);
    const ids = [app_id];
    for (let n = 1; n < 20; n++) {
      const r = await call(a, 'save', { job: { ...job, title: 'Test role ' + n }, resume_id: first });
      ids.push(r.id);
    }
    for (const resume_id of [first, second]) {
      const batch = await call(a, 'evaluate', { ids, resume_id });
      assert.equal(batch.rows.length, 20);
      assert(batch.rows.every((row) => Number.isFinite(row.result.score)));
    }
    const after = await call(a, 'list');
    assert.equal(after.analyses.length, 42);
    assert.equal(after.stats.total, 20);
    assert.equal(after.applications.find((x) => x.id === app_id).status, 'Offer');
    await sql('delete from users where id=$1', [a]);
    assert.equal((await sql('select * from career.resumes where owner=$1', [a])).length, 0);
    console.log(
      'Career API and PostgreSQL checks passed including PDF parsing, grants, privacy, history, comparison, retry and cascade.',
    );
  } finally {
    server.close();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
