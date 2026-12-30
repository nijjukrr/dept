const router = require('express').Router();
const {randomUUID} = require('crypto');
const {supabase} = require('../db/supabase');

function folder(user) {
  if (user.is_hod || user.role === 'admin') return 'events/department';
  const section = user.role === 'student' ? user.class : user.advising_class;
  const batch = user.role === 'student' ? user.batch : user.advising_batch;
  return batch && section ? 'events/'+Buffer.from(JSON.stringify([batch,section])).toString('hex') : null;
}

const bucket = () => supabase.storage.from('achievement-proofs');
router.get('/',async (req,res)=>{
  try {
    const folders = new Set(['events/department',folder(req.user)].filter(Boolean));
    const lists = await Promise.all([...folders].map(async path=>{
      const {data,error} = await bucket().list(path,{limit:10,sortBy:{column:'created_at',order:'desc'}});
      if (error) throw error;
      return Promise.all(data.filter(file=>file.name.endsWith('.json')).map(async file=>{
        const result = await bucket().download(path+'/'+file.name);
        if (result.error) throw result.error;
        const post = JSON.parse(await result.data.text());
        if (post.file) {
          const signed = await bucket().createSignedUrl(path+'/'+post.file,3600);
          post.link = signed.data?.signedUrl;
        }
        return post;
      }));
    }));
    res.json(lists.flat().sort((a,b)=>b.created.localeCompare(a.created)));
  } catch {
    res.status(503).json({error:'Could not load announcements.'});
  }
});

router.post('/',async(req,res)=>{
  const path = folder(req.user);
  if (!path || (!req.user.is_hod && req.user.role!=='admin')) return res.sendStatus(403);
  const {title,message,date,attachment} = req.body;
  if (![title,message].every(s=>typeof s==='string' && s.trim()) || title.length>120 || message.length>2000 ||
    (date && (typeof date!=='string' || !/^20\d\d-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)))))
    return res.status(400).json({error:'Review the event details.'});
  const id = randomUUID();
  const post = {id,title,message,date,created:new Date().toISOString(),scope:path==='events/department'?'Department':'Class'};
  try {
    if (attachment) {
      if (typeof attachment !== 'string' || !attachment.startsWith('data:application/pdf;base64,')) return res.sendStatus(400);
      const file = Buffer.from(attachment.split(',')[1],'base64');
      if (file.length>1048576 || file.toString('ascii',0,5)!=='%PDF-') return res.sendStatus(400);
      post.file = id+'.pdf';
      const upload = await bucket().upload(path+'/'+post.file,file,{contentType:'application/pdf'});
      if (upload.error) throw upload.error;
    }
    const result = await bucket().upload(path+'/'+id+'.json',Buffer.from(JSON.stringify(post)),{contentType:'application/json'});
    if (result.error) {
      if (post.file) await bucket().remove([path+'/'+post.file]);
      throw result.error;
    }
    res.status(201).json(post);
  } catch {
    res.status(503).json({error:'Publication failed. Please retry.'});
  }
});
module.exports = router;
