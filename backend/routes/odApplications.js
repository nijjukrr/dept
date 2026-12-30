const router = require('express').Router();
const { authMiddleware } = require('../middleware/auth');
const { supabase } = require('../db/supabase');
const fields = 'id,student_name,roll_no,section,batch,event,institution,venue,starts,ends,status,followup,members,team_name,remarks';
router.use(authMiddleware);
function scope(query, user) {
  if (user.role === 'student') return query.or('student_id.eq.'+user.id+',member_ids.cs.{'+user.id+'}');
  if (user.role === 'admin' || user.is_hod) return query;
  return query.eq('section', user.advising_class || '').eq('batch', user.advising_batch || '');
}
function respond(res, result) {
  if (result.error) return res.status(result.error.code === '23505' ? 409 : 503).json({error:'Application could not be saved or loaded. Check for duplicates and retry.'});
  return res.json(result.data);
}
router.get('/', async (req,res) => respond(res, await scope(supabase.from('od_applications').select(fields),req.user).order('created_at',{ascending:false})));
router.get('/:id/proof', async (req,res) => {
  const {data} = await scope(supabase.from('od_applications').select('proof').eq('id',req.params.id),req.user).maybeSingle();
  if (!data) return res.sendStatus(404);
  res.set({'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="invitation.pdf"'}).type('application/pdf').send(Buffer.from(data.proof,'base64'));
});
router.post('/', async (req,res) => {
  const u=req.user;
  if(u.role!=='student') return res.sendStatus(403);
  const {event,institution,venue,starts,ends,proof}=req.body;
  const day = 86400000;
  const date = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
  const ahead = (Date.parse(starts)-Date.parse(new Date().toISOString().slice(0,10)))/day;
  if (![event,institution,venue].every(s=>typeof s==='string' && s.trim().length>=3 && s.length<=150 && /\p{L}.{0,}\p{L}/u.test(s)) || !date(starts) || !date(ends) || ahead<2 || ahead>365 || ends<starts || Date.parse(ends)-Date.parse(starts)>6*day) return res.status(400).json({error:'Check event details and dates (2–365 days ahead, up to seven days).'});
  if(typeof proof!=='string' || proof.length>1398104 || !Buffer.from(proof,'base64').subarray(0,5).equals(Buffer.from('%PDF-'))) return res.status(400).json({error:'Attach a PDF invitation up to 1 MB.'});
  const submitted=req.body.members??[];
  if (!Array.isArray(submitted)) return res.sendStatus(400);
  const ids=[...new Set(submitted.map(m=>m?.user_id).filter(id=>id!==u.id))];
  const members=[{name:u.name,roll_no:u.roll_no}];
  if (ids.length) {
    if (ids.some(id=>typeof id!=='string' || !/^[a-f0-9-]{36}$/i.test(id))) return res.sendStatus(400);
    const {data,error}=await supabase.from('students').select('name,roll_no')
      .eq('class',u.class).eq('batch',u.batch).in('user_id',ids);
    if (error || data.length!==ids.length) return res.status(400).json({error:'Select students from your class and batch.'});
    members.push(...data);
  }
  const team_name=String(req.body.team_name||'').trim().slice(0,120);
  const remarks=String(req.body.remarks||'').trim().slice(0,500);
  const result = await supabase.from('od_applications').insert({student_id:u.id,member_ids:ids,members,team_name,remarks,student_name:u.name,roll_no:u.roll_no,section:u.class,batch:u.batch,event:event.trim(),institution:institution.trim(),venue:venue.trim(),starts,ends,proof}).select(fields).single();
  if (result.data) await require('./od').notifySubmission(u,result.data.event,result.data.id);
  return respond(res,result);
});
router.patch('/:id/followup', async (req,res) => {
  const u=req.user, hod=u.role==='admin'||u.is_hod;
  const followup=req.body.followup;
  const previous = hod && followup==='Met' ? ['Due','Advisor alerted','Student reminded']
    : hod && followup==='Advisor alerted' ? ['Due']
    : !hod && u.role==='faculty' && followup==='Student reminded' ? ['Advisor alerted'] : null;
  if (!previous) return res.sendStatus(403);
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  if ([0,6].includes(new Date(today).getUTCDay())) return res.status(409).json({error:'Follow up on a working day.'});
  let query=scope(supabase.from('od_applications').update({followup}).eq('id',req.params.id)
    .eq('status','Approved').lt('ends',today).in('followup',previous),u);
  if (!hod) query=query.eq('advisor_id',u.id);
  const result=await query.select(fields).maybeSingle();
  if (!result.data && !result.error) return res.status(409).json({error:'Meeting not due or already updated.'});
  return respond(res,result);
});
router.patch('/:id', async (req,res) => {
  const u=req.user, hod=u.role==='admin'||u.is_hod, status=req.body.status;
  if ((!hod && u.role!=='faculty') || !(hod?['Approved','Rejected','Meet HOD']:['Pending HOD','Rejected']).includes(status)) return res.sendStatus(403);
  const before = hod ? (status==='Meet HOD'?['Pending HOD']:['Pending HOD','Meet HOD']) : ['Pending advisor'];
  const result=await scope(supabase.from('od_applications').update({status,[hod?'hod_id':'advisor_id']:u.id}).eq('id',req.params.id).in('status',before),u).select(fields).maybeSingle();
  if (!result.error && !result.data) return res.status(409).json({error:'Request is outside your scope or already reviewed.'});
  return respond(res,result);
});
module.exports=router;
