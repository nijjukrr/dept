import {notify} from './demoNotifications';
import {roster} from './demo';
const lifetime = 5 * 60 * 1000;
const attachments = new Map();
const achievements = new Map();
const connectionKey = 'inceptron-demo-platforms-v1';
const connections = new Map();

function persistConnections() {
  if (connections.size) sessionStorage.setItem(connectionKey, JSON.stringify([...connections]));
  else sessionStorage.removeItem(connectionKey);
}
const hosts = {
  leetcode: 'leetcode.com', codeforces: 'codeforces.com',
  geeksforgeeks: 'geeksforgeeks.org', hackerrank: 'hackerrank.com',
};

function expire() {
  let changed = false;
  for (const store of [attachments,achievements,connections]) {
    for (const [key,value] of store) {
      if (value.expires > Date.now()) continue;
      store.delete(key);
      if (store === attachments) URL.revokeObjectURL(key);
      changed = true;
    }
  }
  if (changed) {
    persistConnections();
    window.dispatchEvent(new Event('demo-expired'));
    window.dispatchEvent(new Event('inbox-change'));
  }
}

function save(store,key,value,expires = Date.now()+lifetime) {
  store.set(key,{value,expires});
  if (store === connections) persistConnections();
  setTimeout(expire,Math.max(0,expires-Date.now())+10);
}

// Restore only this tab's demo links, without restarting the five-minute clock.
if (sessionStorage.getItem(connectionKey)) {
  try {
    for (const [code, entry] of JSON.parse(sessionStorage.getItem(connectionKey))) {
      if (Object.hasOwn(hosts,code) && entry.expires > Date.now()) {
        save(connections,code,entry.value,entry.expires);
      }
    }
  } catch {
    connections.clear();
  }
  persistConnections();
}
document.addEventListener('visibilitychange',expire);

function profileHandle(code,input) {
  let handle = input.trim().replace(/^@/,'');
  if (handle.includes('/')) {
    const url = new URL(/^https?:/i.test(handle) ? handle : 'https://'+handle);
    if (url.hostname.replace(/^www\./,'') !== hosts[code]) return '';
    handle = url.pathname.split('/').filter(Boolean).pop() || '';
  }
  return /^[\w.-]{1,80}$/.test(handle) ? handle : '';
}

export async function demoStudent(config) {
  const role=sessionStorage.getItem('SIET_demo_role');
  expire();
  const {url,method} = config;
  const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
  const student=roster.find(s=>s.id==='sample-1');
  const all=[...achievements.values()].map(entry=>entry.value).reverse();
  const approved=all.filter(a=>a.verified);
  if (student) {
    student.score=approved.reduce((sum,a)=>sum+a.points,0);
    student.achievement_count=approved.length;
  }
  if (url==='/achievements/recent/approved') return approved;
  if (url==='/achievements/user/sample-1') return all;
  if (url==='/leaderboard/top') return roster.filter(s=>s.score>0).sort((a,b)=>b.score-a.score);
  if (url==='/admin/overview-stats') return {totalStudents:roster.length,totalAchievements:approved.length,
    avgScore:Math.round((student?.score||0)/Math.max(1,roster.length)),topStudents:roster.filter(s=>s.score>0)};
  if (url==='/leaderboard/stats') return {totalStudents:roster.length,totalAchievements:approved.length,
    totalHackathonWins:approved.filter(a=>a.type==='hackathon' && a.position==='1st').length,
    totalInternships:approved.filter(a=>a.type==='internship').length};
  if (role==='advisor') {
    const pending=all.filter(a=>a.status==='pending');
    if (url==='/achievements/all/pending') return pending;
    if (url==='/achievements/pending/count') return {count:pending.length};
    if (method==='patch' && url.startsWith('/achievements/')) {
      const [,,id,decision]=url.split('/');
      const achievement=pending.find(a=>a.id===id);
      const verified=decision==='approve';
      if (!achievement || (!verified && (decision!=='reject' || !body?.rejection_reason?.trim()))) throw Error('Check submission or rejection reason.');
      const status=verified?'approved':'rejected';
      Object.assign(achievement,{status,verified,rejection_reason:body?.rejection_reason});
      notify(['student'],'Achievement '+status,achievement.title+(verified?'':' · '+body.rejection_reason),id,achievements.get(id).expires);
      return {achievement,userId:'sample-1',score:(student?.score||0)+(verified?achievement.points:0),achievement_count:approved.length+Number(verified)};
    }
  }
  if (url === '/platforms/admin/connections' && method === 'get' && role === 'hod') {
    return {success:true, connections:student ? [...connections].map(([platformCode,{value}])=>({
      userId:student.id, studentName:student.name, rollNo:student.roll_no,
      class:student.class, batch:student.batch, platformCode, ...value
    })) : []};
  }
  if (url === '/platforms/admin/verify' && method === 'post' && role === 'hod') {
    const entry = connections.get(body.platformCode);
    if (!student || body.userId !== student.id || !entry || typeof body.verified !== 'boolean') {
      throw Error('This demo connection is no longer available.');
    }
    if (entry.value.status !== 'connected') throw Error('Reconnect the profile before verifying it.');
    entry.value.ownershipVerified = body.verified;
    persistConnections();
    return {success:true};
  }
  if (url.split('?')[0]==='/platforms/leaderboard') {
    const filter = new URLSearchParams(url.split('?')[1]);
    const leaderboard = roster.filter(s=>['class','batch'].every(k=>
      !filter.get(k) || filter.get(k)==='all' || filter.get(k)===s[k]
    )).map(s=>{
      const row = {userId:s.id, name:s.name, rollNo:s.roll_no, class:s.class, batch:s.batch,
        totalScore:0,totalProblems:0,easySolved:0,mediumSolved:0,hardSolved:0,
        easyPoints:0,mediumPoints:0,hardPoints:0,platformBreakdown:{}};
      if (s.id===student?.id) {
        for (const [code,{value}] of connections) {
          if (value.status!=='connected') continue;
          const {metrics,score} = value;
          const solved = metrics.totalSolved ?? metrics.solvedProblems ??
            (score.easySolved+score.mediumSolved+score.hardSolved);
          row.platformBreakdown[code] = {...score,metrics,solvedProblems:solved,
            connected:true,ownershipVerified:Boolean(value.ownershipVerified),status:value.status,handle:role==='student'?value.handle:undefined};
          row.totalProblems += Number(solved);
          for (const key of ['easySolved','mediumSolved','hardSolved','easyPoints','mediumPoints','hardPoints','totalScore']) {
            row[key] += score[key];
          }
        }
      }
      return row;
    }).sort((a,b)=>b.totalScore-a.totalScore || b.totalProblems-a.totalProblems);
    return {leaderboard:leaderboard.map((row,i)=>({...row,rank:i+1}))};
  }
  if (role!=='student') return;
  if (url==='/users/sample-1' && method==='put' && student) {
    for (const key of ['bio','linkedin','github','instagram','twitter','portfolio','phone','phone_public','dob_public']) {
      if (Object.hasOwn(body,key)) student[key]=body[key];
    }
    return {...student};
  }
  if (url === '/uploads/proof' && method === 'post') {
    const file = body.get('file');
    if (!file || !['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type) || file.size>5242880)
      throw Error('Choose a PDF, JPEG or PNG under 5 MB.');
    const ref = URL.createObjectURL(file);
    save(attachments,ref,true);
    return {storage_ref:ref};
  }
  if (url === '/achievements' && method === 'post') {
    const proof = body.proof_url || '';
    if (proof && !attachments.has(proof) && !/^https?:\/\//i.test(proof)) throw Error('Attach your document again.');
    const id = crypto.randomUUID();
    if (!student) throw Error('Demo student was removed. Reload to reset the demo roster.');
    const points=body.type==='hackathon'?({'1st':100,'2nd':60,'3rd':40}[body.position]||10):
      body.type==='internship'?({long:70,medium:40}[body.duration]||20):body.type==='project'?25:body.type==='course'?15:10;
    const achievement = {...body,id,user_id:'sample-1',student_name:student.name,roll_no:student.roll_no,class:student.class,batch:student.batch,status:'pending',verified:false,points,created_at:new Date().toISOString()};
    save(achievements,id,achievement,attachments.get(proof)?.expires);
    notify(['advisor'],'Achievement to review',student.name+' · '+achievement.title,id,achievements.get(id).expires);
    return {achievement};
  }

  if (url.startsWith('/achievements/') && method === 'delete') {
    const id = url.split('/').pop();
    const ref = achievements.get(id)?.value.proof_url;
    if (attachments.delete(ref)) URL.revokeObjectURL(ref);
    achievements.delete(id);
    return {success:true};
  }
  if (url === '/platforms') return {configured:true,platforms:Object.keys(hosts).map(code=>({code,connection:connections.get(code)?.value}))};
  if (url === '/platforms/connect') {
    const code = body.platformCode;
    const handle = profileHandle(code,body.handle);
    if (!handle || !Object.hasOwn(hosts,code)) throw Error('Enter a valid handle or matching profile URL.');
    const connection = {handle,status:'sync_error',metrics:{}};
    try {
      const response = await fetch(config.baseURL.replace(/\/$/,'')+'/public/platform-stats',{
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit',
        body:JSON.stringify({code,handle}), signal:AbortSignal.timeout(15000),
      });
      if (response.ok) {
        const {metrics,score} = await response.json();
        if (score && metrics && Object.values(metrics).some(v=>v!=null)) {
          Object.assign(connection,{metrics,score,competitiveContribution:score.totalScore,status:'connected',lastSyncedAt:new Date().toISOString()});
        }
      }
    } catch {
      // Keep the local handle available for removal when the provider is offline.
    }
    save(connections,code,connection);
    return {connection};
  }
  if (url.startsWith('/platforms/') && method === 'delete') {
    connections.delete(url.split('/').pop());
    persistConnections();
    return {success:true};
  }
}

export const hasProof = ref => attachments.has(ref);
