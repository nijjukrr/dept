const express = require('express');
const { Pool } = require('pg');
const rag = require('../knowledge/rag');
const { rateLimit } = require('express-rate-limit');
function check(ok, message = 'Material unavailable.', status = 403) {
  if (!ok) throw Object.assign(Error(message), { safe: status });
}
const clean = (v, max = 140) => {
  check(
    typeof v === 'string' && v.trim() && v.length <= max && !v.includes('\0'),
    'Check the required fields and lengths.',
    400
  );
  return v.trim();
};
const visible =
  "d.department=$1 and (d.owner_id=$2 or ($3 and d.scope<>'private') or (d.state='published' and (d.scope='department' or ($4 and d.scope='faculty'))))";
const current = 'join jobs j on (j.doc,j.version)=(d.id,d.version)';
const ready = " and j.status='ready' and d.state='published'";
module.exports = function ({ pool, authMiddleware }) {
  const router = express.Router();
  if (!pool && process.env.KNOWLEDGE_DATABASE_URL)
    pool = new Pool({
      connectionString: process.env.KNOWLEDGE_DATABASE_URL,
      max: 6,
      connectionTimeoutMillis: 5000,
    });
  router.use(
    authMiddleware,
    rateLimit({ windowMs: 60000, limit: 70, keyGenerator: (req) => String(req.user.id) })
  );
  router.post('/:op', async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    let db;
    try {
      check(pool, 'Connect the knowledge database to enable this library.', 503);
      const { op } = req.params,
        b = req.body || {},
        u = req.user;
      const staff = ['admin', 'faculty'].includes(u.role),
        admin = staff && (u.role === 'admin' || !!u.is_hod);
      const dept = staff ? u.department : String(u.class || '').split('-')[0];
      check(dept && (staff || u.role === 'student'));
      const args = [dept, u.id, admin, staff];
      db = await pool.connect();
      const query = async (sql, p = []) => (await db.query(sql, p)).rows;
      const one = async (...a) => (await query(...a))[0];
      await query('begin');
      await query('set local search_path=knowledge,pg_catalog');
      const done = async (data) => {
        await query('commit');
        res.json(data);
      };
      const config = (await one('select rerank,generate from settings where department=$1', [
        dept,
      ])) || { rerank: true, generate: true };
      if (op === 'library') {
        const documents = await query(
          `select d.*,j.status,f.name faculty,b.doc is not null bookmarked from documents d ${current} left join public.faculty f on f.user_id=d.owner_id left join bookmarks b on b.doc=d.id and b.owner_id=$2 where ${visible} order by d.created_at desc`,
          args
        );
        return await done({ documents, config, admin, staff, dept, model: rag.model });
      }
      if (op === 'settings') {
        check(admin);
        await query(
          'insert into settings values ($1,$2,$3) on conflict(department) do update set rerank=$2,generate=$3',
          [dept, b.rerank === true, b.generate === true]
        );
        return await done({ ok: true });
      }
      if (op === 'metrics') {
        check(staff);
        return await done({
          questions: await query(
            "select question,count(*) frequency,count(*) filter(where not supported) unsupported,count(*) filter(where vote='Report') reports from messages m join sessions h on h.id=m.session join public.users u on u.id=h.owner_id left join feedback f on f.message=m.id where m.department=$1 and u.role='student' and m.answer<>'' group by question order by 4 desc,2 desc limit 60",
            [dept]
          ),
          results:
            (await one('select results from evaluations order by created_at desc limit 1'))
              ?.results || require('../knowledge/benchmark.json'),
        });
      }
      const history = `select m.*,h.subject,f.vote,coalesce((select json_agg(json_build_object('doc',c.doc,'title',d.title,'page',c.page,'version',c.version,'heading',c.heading,'subject',d.subject,'excerpt',c.body) order by s.position) from sources s join chunks c on c.id=s.chunk join documents d on d.id=c.doc where s.message=m.id),'[]') citations
 from messages m join sessions h on h.id=m.session left join feedback f on f.message=m.id where m.answer<>'' and h.owner_id=$2 and m.department=$1 and (not m.supported or (exists(select 1 from sources where message=m.id) and not exists(select 1 from sources s join chunks c on c.id=s.chunk join documents d on d.id=c.doc where s.message=m.id and not (${visible} and d.version=c.version and d.state='published'))))`;
      if (op === 'history')
        return await done(await query(history + ' order by m.created_at desc limit 200', args));
      if (['vote', 'save'].includes(op)) {
        check(await one(history + ' and m.id=$5', [...args, b.id]));
        if (op === 'save') await query('update messages set saved=not saved where id=$1', [b.id]);
        else
          await query(
            'insert into feedback(message,vote) values($1,$2) on conflict(message) do update set vote=$2,updated_at=now()',
            [b.id, b.vote]
          );
        return await done({ ok: true });
      }
      if (['search', 'ask'].includes(op)) {
        const question = clean(b.question, 600),
          subject = clean(b.subject);
        let q = question,
          session = b.session;
        if (session) {
          const last = await one(
            history + ' and m.session=$5 and h.subject=$6 order by m.created_at desc limit 1',
            [...args, session, subject]
          );
          check(last);
          if (/\b(it|they|its|that|those|these|them)\b/i.test(q))
            q = last.question + ' ' + q.replace(/\b(that|those|them)\b/gi, '');
        }
        const rows = await query(
          `select c.*,d.title,d.subject,d.unit,d.scope,ts_rank(c.words,plainto_tsquery('english',$6)) ft from documents d ${current} join chunks c on (c.doc,c.version)=(d.id,d.version) where ${visible} ${ready} and d.subject=$5 and ($7::uuid is null or d.id=$7) order by ft desc,c.id limit 3000`,
          [...args, subject, q, b.doc || null]
        );
        if (op === 'ask') {
          res.type('application/x-ndjson');
          res.write(JSON.stringify({ status: 'Finding relevant pages…' }) + '\n');
        }
        let vector;
        if (rows.some((r) => r.model === rag.model)) vector = (await rag.embed([q]))[0];
        const ranked = rag.rank(
          q,
          rows.map((r) => (r.model === rag.model ? r : { ...r, embedding: null })),
          vector,
          config.rerank
        );
        const cite = (r) => ({
          title: r.title,
          doc: r.doc,
          subject: r.subject,
          page: r.page,
          heading: r.heading,
          version: r.version,
          excerpt: r.body,
        });
        if (op === 'search') return await done(ranked.map(cite));
        res.write(
          JSON.stringify({ status: 'Checking the answer against the source text…' }) + '\n'
        );
        const result = await rag.answer(q, ranked, config.generate);
        for (const r of result.sources)
          check(
            await one(
              `select d.id from documents d ${current} where ${visible} ${ready} and d.id=$5 and d.version=$6 for share of d`,
              [...args, r.doc, r.version]
            )
          );
        if (!session)
          session = (
            await one('insert into sessions(owner_id,subject) values($1,$2) returning id', [
              u.id,
              subject,
            ])
          ).id;
        const msg = await one(
          'insert into messages(session,department,question,answer,supported) values($1,$2,$3,$4,$5) returning *',
          [session, dept, question, result.answer, !!result.sources.length]
        );
        for (const [i, r] of result.sources.entries())
          await query('insert into sources values($1,$2,$3)', [msg.id, r.id, i]);
        await query('commit');
        for (const text of result.answer.match(/[\s\S]{1,90}/g))
          res.write(JSON.stringify({ text }) + '\n');
        return res.end(JSON.stringify({ ...msg, citations: result.sources.map(cite) }) + '\n');
      }
      let doc;
      if (b.id) {
        doc = await one(
          `select d.*,j.status from documents d ${current} where ${visible} and d.id=$5 for update of d`,
          [...args, b.id]
        );
        check(doc);
        if (op === 'source') {
          check(doc.version === b.version, 'This version has been withdrawn.', 404);
          const source = await one(
            "select mime,encode(original,'base64') content from versions where doc=$1 and version=$2",
            [doc.id, doc.version]
          );
          return await done(source);
        }
        if (op === 'bookmark') {
          const removed = await one(
            'delete from bookmarks where owner_id=$1 and doc=$2 returning doc',
            [u.id, doc.id]
          );
          if (!removed) await query('insert into bookmarks values($1,$2)', [u.id, doc.id]);
          return await done({ ok: true });
        }
      }
      check(staff && (!doc || admin || doc.owner_id === u.id));
      if (op === 'upload') {
        const { pages, mime } = b;
        check(
          Array.isArray(pages) &&
            pages.length > 0 &&
            pages.length <= 60 &&
            pages.every((p) => typeof p === 'string') &&
            pages.join('').trim().length > 10 &&
            pages.join('').length <= 300000,
          'Provide 1–60 readable pages.',
          400
        );
        const bytes = Buffer.from(clean(b.content, 11500000), 'base64');
        const magic = {
          'application/pdf': '255044462d',
          'image/png': '89504e470d0a1a0a',
          'image/jpeg': 'ffd8ff',
        };
        check(
          Object.hasOwn(magic, mime) &&
            bytes.subarray(0, 8).toString('hex').startsWith(magic[mime]) &&
            bytes.length <= 8388608,
          'Choose a PDF, PNG or JPEG up to 8 MB.',
          400
        );
        if (doc)
          doc = await one(
            "update documents set version=version+1,state='draft' where id=$1 returning *",
            [doc.id]
          );
        else
          doc = await one(
            'insert into documents(owner_id,department,title,subject,semester,unit,kind,academic_year,scope,description) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *',
            [
              u.id,
              dept,
              clean(b.title),
              clean(b.subject),
              b.semester,
              clean(b.unit),
              clean(b.kind),
              clean(b.year),
              b.scope,
              clean(b.description || 'Academic material', 600),
            ]
          );
        await query('insert into versions values($1,$2,$3,$4,$5)', [
          doc.id,
          doc.version,
          mime,
          bytes,
          JSON.stringify(pages),
        ]);
        await query("insert into jobs(doc,version,status) values($1,$2,'queued')", [
          doc.id,
          doc.version,
        ]);
        return await done(doc);
      }
      check(doc);
      const key = [doc.id, doc.version];
      if (op === 'state') {
        check(
          ['draft', 'archived', 'published'].includes(b.state) &&
            (b.state !== 'published' || doc.status === 'ready'),
          'Index the document before publishing.',
          400
        );
        await query('update documents set state=$2 where id=$1', [doc.id, b.state]);
      } else if (op === 'index') {
        const { pages } = await one('select pages from versions where doc=$1 and version=$2', key);
        const rows = rag.chunks(pages);
        check(
          rows.length && rows.length <= 600,
          'No usable text or too many sections. Split the file.',
          400
        );
        await query(
          "update jobs set status='processing',updated_at=now() where doc=$1 and version=$2",
          key
        );
        await query('commit');
        let embeddings;
        try {
          embeddings = await rag.embed(rows.map((r) => r.body));
        } catch (e) {
          await query("update knowledge.jobs set status='failed' where doc=$1 and version=$2", key);
          throw e;
        }
        await query('begin');
        await query('set local search_path=knowledge,pg_catalog');
        check(await one('select id from documents where id=$1 and version=$2 for update', key));
        const old = await query(
          'select id,page,heading,body from chunks where doc=$1 and version=$2',
          key
        );
        for (const [i, row] of rows.entries()) {
          const k = old.findIndex(
            (r) => r.body === row.body && r.page === row.page && r.heading === row.heading
          );
          if (k >= 0)
            await query('update chunks set model=$2,embedding=$3 where id=$1', [
              old.splice(k, 1)[0].id,
              rag.model,
              embeddings[i],
            ]);
          else
            await query(
              'insert into chunks(doc,version,heading,page,body,model,embedding) values($1,$2,$3,$4,$5,$6,$7)',
              [...key, row.heading, row.page, row.body, rag.model, embeddings[i]]
            );
        }
        await query('delete from chunks where id=any($1::uuid[])', [old.map((r) => r.id)]);
        await query(
          "update jobs set status='ready',updated_at=now() where doc=$1 and version=$2",
          key
        );
      } else if (op === 'remove' && doc.state === 'archived')
        await query('delete from documents where id=$1', [doc.id]);
      else check(false);
      await done({ ok: true });
    } catch (e) {
      if (db) await db.query('rollback').catch(() => {});
      if (res.headersSent) {
        res.end(
          JSON.stringify({
            error: 'Answer unavailable. Check the local model or refresh the library.',
          }) + '\n'
        );
      } else
        res.status(e.safe || 503).json({
          error: e.safe
            ? e.message
            : 'Operation failed. Check database, file and local Ollama models, then retry.',
        });
    } finally {
      db?.release();
    }
  });
  return router;
};
