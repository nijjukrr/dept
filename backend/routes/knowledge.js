const { validate, status } = require('../knowledge/config');
const { index } = require('../knowledge/indexing');
const { ingest } = require('../knowledge/ingest');
const { pipeline } = require('../knowledge/pipeline');
const { memory } = require('../knowledge/routing');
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
      const stored = await one('select * from settings where department=$1', [dept]);
      const config = validate(
        stored ? { ...stored.options, generate: stored.generate, rerank: stored.rerank } : {}
      );
      if (op === 'library') {
        const documents = await query(
          `select d.*,j.status,f.name faculty,b.doc is not null bookmarked from documents d ${current} left join public.faculty f on f.user_id=d.owner_id left join bookmarks b on b.doc=d.id and b.owner_id=$2 where ${visible} order by d.created_at desc`,
          args
        );
        return await done({
          documents,
          config: admin ? config : { ocr: config.ocr },
          admin,
          staff,
          dept,
        });
      }
      if (op === 'models') {
        check(admin);
        return await done({
          ...(await status(b.host || config.host)),
          changes: await query(
            'select id,created_at,prior from config_history where department=$1 order by created_at desc limit 10',
            [dept]
          ),
        });
      }
      if (op === 'settings' || op === 'rollback') {
        check(admin);
        await query('select pg_advisory_xact_lock(hashtext($1))', ['knowledge:' + dept]);
        const latest = await one('select * from settings where department=$1', [dept]);
        const prior = validate(
          latest ? { ...latest.options, generate: latest.generate, rerank: latest.rerank } : {}
        );
        const revision =
          op === 'rollback'
            ? await one('select prior from config_history where department=$1 and id=$2', [
                dept,
                b.id,
              ])
            : null;
        check(op !== 'rollback' || revision);
        const next = validate(revision?.prior || b);
        await query('insert into config_history(department,changed_by,prior) values($1,$2,$3)', [
          dept,
          u.id,
          prior,
        ]);
        await query(
          'insert into settings(department,rerank,generate,options) values ($1,$2,$3,$4) on conflict(department) do update set rerank=$2,generate=$3,options=$4',
          [dept, next.rerank, next.generate, next]
        );
        return await done({ ok: true });
      }
      if (op === 'metrics') {
        check(staff);
        return await done({
          comparisons: require('../knowledge/comparison.json'),
          routes: await query(
            "select diagnostics->>'route' route, count(*) total,round(avg((diagnostics->>'ms')::numeric)) ms from messages where department=$1 and diagnostics ? 'route' group by 1",
            [dept]
          ),
          questions: await query(
            "select question,count(*) frequency,count(*) filter(where not supported) unsupported,count(*) filter(where vote='Report') reports from messages m join sessions h on h.id=m.session join public.users u on u.id=h.owner_id left join feedback f on f.message=m.id where m.department=$1 and u.role='student' and m.answer<>'' group by question order by 4 desc,2 desc limit 60",
            [dept]
          ),
          results:
            (await one('select results from evaluations order by created_at desc limit 1'))
              ?.results || require('../knowledge/benchmark.json'),
        });
      }
      // Keep private ranking scores and internal chunk identifiers in the database.
      const history = `select m.id,m.session,m.department,m.question,m.answer,m.supported,m.saved,m.created_at,m.diagnostics,h.subject,h.memory_reset,f.vote,coalesce((select json_agg(json_build_object('doc',c.doc,'title',d.title,'page',c.page,'version',c.version,'heading',c.heading,'subject',d.subject,'excerpt',c.body,'section',v.mime like 'text/%' or v.mime like 'application/vnd.%') order by s.position) from sources s join chunks c on c.id=s.chunk join documents d on d.id=c.doc join versions v on (v.doc,v.version)=(c.doc,c.version) where s.message=m.id),'[]') citations
 from messages m join sessions h on h.id=m.session left join feedback f on f.message=m.id where m.answer<>'' and h.owner_id=$2 and m.department=$1 and (not m.supported or (exists(select 1 from sources where message=m.id) and not exists(select 1 from sources s join chunks c on c.id=s.chunk join documents d on d.id=c.doc where s.message=m.id and not (${visible} and d.version=c.version and d.state='published'))))`;
      const present = (msg) => ({
        ...msg,
        diagnostics: {
          status: msg.diagnostics.status,
          route: msg.diagnostics.route,
          steps: msg.diagnostics.steps?.map(({ status, citations, unit }) => ({
            status,
            citations,
            unit,
          })),
        },
      });
      if (op === 'history')
        return await done(
          (await query(history + ' order by m.created_at desc limit 200', args)).map(present)
        );
      if (['reset', 'delete', 'export', 'summary'].includes(op)) {
        const owned = await one('select id from sessions where id=$1 and owner_id=$2 for update', [
          b.session,
          u.id,
        ]);
        check(owned);
        if (op === 'delete') await query('delete from sessions where id=$1', [owned.id]);
        else if (op === 'reset')
          await query('update sessions set memory_reset=clock_timestamp() where id=$1', [owned.id]);
        else {
          const messages = await query(history + ' and m.session=$5 order by m.created_at desc', [
            ...args,
            owned.id,
          ]);
          if (op === 'export')
            return await done(
              messages
                .reverse()
                .map(({ subject, question, answer, citations, created_at }) => ({
                  subject,
                  question,
                  answer,
                  citations,
                  created_at,
                }))
            );
          const { title, summary } = memory(
            messages.filter((t) => !t.memory_reset || t.created_at > t.memory_reset).slice(0, 8)
          );
          return await done({ title, summary });
        }
        return await done({ ok: true });
      }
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
        let session = b.session;
        let turns = [];
        if (session) {
          check(
            await one(
              'select id from sessions where id=$1 and owner_id=$2 and subject=$3 for share',
              [session, u.id, subject]
            )
          );
          turns = await query(
            history +
              ' and m.session=$5 and (h.memory_reset is null or m.created_at>h.memory_reset) order by m.created_at desc limit 8',
            [...args, session]
          );
        }
        const unit = b.unit ? clean(b.unit) : null;
        const units = /\bunit\s+/i.test(question)
          ? (
              await query(
                `select distinct d.unit from documents d ${current} where ${visible} ${ready} and d.subject=$5 and ($6::uuid is null or d.id=$6) and ($7::text is null or d.unit=$7)`,
                [...args, subject, b.doc || null, unit]
              )
            ).map((r) => r.unit)
          : [];
        const features =
          config.multi && config.late
            ? 'c.features'
            : config.multi
              ? "c.features-'late'"
              : config.late
                ? "c.features-'sentenceVectors'"
                : "jsonb_build_object('revision',c.features->'revision')";
        const rows = async (q, partUnit) =>
          query(
            `select c.id,c.doc,c.version,c.page,c.heading,c.body,c.model,c.embedding,${features} features,d.title,d.subject,d.unit,d.scope,(v.mime like 'text/%' or v.mime like 'application/vnd.%') as section,ts_rank(c.words,plainto_tsquery('english',$6)) ft from documents d ${current} join chunks c on (c.doc,c.version)=(d.id,d.version) join versions v on (v.doc,v.version)=(c.doc,c.version) where ${visible} ${ready} and d.subject=$5 and ($7::uuid is null or d.id=$7) and ($8::text is null or d.unit=$8) order by ft desc,c.id limit 3000 for share of d`,
            [...args, subject, q, b.doc || null, unit || partUnit || null]
          );
        if (op === 'ask') res.type('application/x-ndjson');
        const progress = (status) => {
          if (op === 'ask' && config.stream) res.write(JSON.stringify({ status }) + '\n');
        };
        const result = await pipeline({
          question,
          turns,
          units,
          c: config,
          rows,
          search: op === 'search',
          filter: !!(b.doc || unit),
          progress,
          onToken: () => progress('Selecting relevant sentences…'),
        });
        const cite = (r) => ({
          title: r.title,
          doc: r.doc,
          subject: r.subject,
          page: r.page,
          heading: r.heading,
          version: r.version,
          excerpt: r.body,
          section: r.section,
        });
        if (op === 'search') return await done(result.matches.map(cite));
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
          'insert into messages(session,department,question,answer,supported,diagnostics) values($1,$2,$3,$4,$5,$6) returning *',
          [session, dept, question, result.answer, !!result.sources.length, result.diagnostics]
        );
        for (const [i, r] of result.sources.entries())
          await query('insert into sources values($1,$2,$3)', [msg.id, r.id, i]);
        await query('commit');
        if (config.stream)
          for (const text of result.answer.match(/[\s\S]{1,90}/g))
            res.write(JSON.stringify({ text }) + '\n');
        return res.end(
          JSON.stringify({ ...present(msg), citations: result.sources.map(cite) }) + '\n'
        );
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
            "select mime,encode(original,'base64') content,case when mime like 'text/%' or mime like 'application/vnd.%' then pages end as sections from versions where doc=$1 and version=$2",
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
        const { pages, mime, bytes } = await ingest(b, config);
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
        const rows = rag.chunks(pages, config);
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
          embeddings = await index(rows, config);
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
            await query('update chunks set model=$2,embedding=$3,features=$4 where id=$1', [
              old.splice(k, 1)[0].id,
              config.embedding,
              embeddings[i].embedding,
              embeddings[i].features,
            ]);
          else
            await query(
              'insert into chunks(doc,version,heading,page,body,model,embedding,features) values($1,$2,$3,$4,$5,$6,$7,$8)',
              [
                ...key,
                row.heading,
                row.page,
                row.body,
                config.embedding,
                embeddings[i].embedding,
                embeddings[i].features,
              ]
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
