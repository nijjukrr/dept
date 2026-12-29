const router = require('express').Router();
const { supabase } = require('../db/supabase');

function classKey(user) {
  const student = user.role === 'student';
  const section = student ? user.class : user.advising_class;
  const batch = student ? user.batch : user.advising_batch;
  return section && batch ? 'class-' + Buffer.from(JSON.stringify([batch,section])).toString('hex') : null;
}

function scope(user) {
  return user.role === 'admin' || user.is_hod ? 'department' : classKey(user);
}

function validDay(value) {
  return typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

const storage = () => supabase.storage.from('achievement-proofs');
const filename = key => 'semester-timelines/' + key + '.json';

router.get('/', async (req,res) => {
  try {
    const keys = [...new Set(['department',scope(req.user)].filter(Boolean))];
    const schedules = await Promise.all(keys.map(async key => {
      const {data,error} = await storage().download(filename(key));
      if (error && (String(error.statusCode) === '404' || /not found|does not exist/i.test(error.message))) return null;
      if (error) throw error;
      return JSON.parse(await data.text());
    }));
    res.json(schedules.filter(Boolean));
  } catch {
    res.status(503).json({error:'Unable to read published schedules.'});
  }
});

router.put('/', async (req,res) => {
  const key = scope(req.user);
  if (!['faculty','admin'].includes(req.user.role) || !key) return res.sendStatus(403);
  const {title,events} = req.body;
  const validText = value => typeof value === 'string' && value.trim() && value.length <= 120;
  if (!validText(title) || !Array.isArray(events) || !events.length || events.length > 60 ||
      !events.every(e=>e && validText(e.title) && validDay(e.start) &&
        (!e.end || (validDay(e.end) && e.end >= e.start)))) {
    return res.status(400).json({error:'Review each milestone and its dates.'});
  }
  const schedule = {title:title.trim(), scope:key === 'department' ? 'Department' : 'Class',
    events:events.map(e=>({title:e.title.trim(),start:e.start,end:e.end || ''}))};
  try {
    const {error} = await storage().upload(filename(key),Buffer.from(JSON.stringify(schedule)),
      {contentType:'application/json',upsert:true,cacheControl:'0'});
    if (error) throw error;
    res.json(schedule);
  } catch {
    res.status(503).json({error:'Unable to save the timeline. Your preview is still available.'});
  }
});
module.exports = router;
