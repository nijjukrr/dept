import { notify } from './demoNotifications';
export const roster = ['Ari','Bea','Cleo','Dara','Eli'].flatMap(first =>
  ['Aster','Brook','Cloud','Dale','Elm'].map(last => first + ' ' + last)
).map((name,index) => ({
  id: 'sample-' + (index+1), user_id: 'sample-' + (index+1), name,
  roll_no: 'DEMO' + String(index+1).padStart(3,'0'), class: 'CSE-A',
  batch: '2025-2029', role: 'student', score: 0, achievement_count: 0,
}));

const demoLead = {...roster[0]};
const store = 'inceptron-fictional-od-v1';
export function demoOD(config) {
  const path = config.url;
  if (path === '/od/students') {
    const term = config.params?.search?.trim().toLowerCase();
    return {students: term ? roster.filter(s => (s.name+' '+s.roll_no).toLowerCase().includes(term)) : []};
  }
  if (!path.startsWith('/od-applications')) return undefined;
  const rows = JSON.parse(sessionStorage.getItem(store) || '[]');
  const role = sessionStorage.getItem('SIET_demo_role');
  const student = demoLead;
  const visible = rows.filter(r => role !== 'student' || r.roll_no === student.roll_no);
  const [, , id, file] = path.split('/');
  const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
  if (config.method === 'get' && !id) return visible;
  const row = visible.find(r => r.id === id);
  if (config.method === 'get' && row && file === 'proof') {
    return new Blob([Uint8Array.from(atob(row.proof), c => c.charCodeAt(0))], {type:'application/pdf'});
  }
  if (config.method==='post' && role==='hod' && id==='sample-completed') {
    const past=new Date(new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'}));
    past.setUTCDate(past.getUTCDate()-7);
    const day=past.toISOString().slice(0,10);
    const next={id:crypto.randomUUID(),student_name:student.name,roll_no:student.roll_no,
      section:student.class,batch:student.batch,status:'Approved',event:'Sample · Campus innovation day',
      institution:'Demo College',venue:'Main auditorium',starts:day,ends:day,proof:body.proof};
    sessionStorage.setItem(store,JSON.stringify([next,...rows]));
    notify(['student','advisor'],'OD · Approved',next.event+' · Meet the HOD to report your result.',next.id);
    return next;
  }
  if (config.method === 'post' && role === 'student') {
    const day = 86400000, today = Date.parse(new Date().toISOString().slice(0,10));
    const start = Date.parse(body.starts), end = Date.parse(body.ends);
    if (![body.event,body.institution,body.venue].every(s => s?.length >= 3 && /\p{L}.*\p{L}/u.test(s)) ||
        start < today+2*day || start > today+365*day || end < start || end-start > 6*day)
      throw Error('Enter the event, host and venue. Apply 2–365 days ahead for up to seven days.');
    if (visible.some(r => r.event === body.event && r.starts === body.starts)) throw Error('This request already exists.');
    const lead = student;
    const next = {...body,id:crypto.randomUUID(),student_name:lead.name,roll_no:lead.roll_no,
      section:student.class,batch:student.batch,status:'Pending advisor'};
    sessionStorage.setItem(store,JSON.stringify([next,...rows]));
    notify(['advisor','hod'],'New OD request',next.student_name+' · '+next.event,next.id);
    return next;
  }
  if (config.method === 'patch' && row) {
    const message=row.student_name+' · '+row.event;
    if (file==='followup') {
      const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
      const state=row.followup || 'Due';
      const target=body.followup;
      if (row.status!=='Approved' || row.ends>=today || [0,6].includes(new Date(today).getUTCDay()) || state==='Met')
        throw Error('Meeting not due or already completed.');
      if (role==='hod' && target==='Met')
        notify(['student','advisor'],'HOD meeting completed',message,id);
      else if (role==='hod' && target==='Advisor alerted' && state==='Due')
        notify(['advisor'],'Please remind the student to meet the HOD',message,id);
      else if (role==='advisor' && target==='Student reminded' && state==='Advisor alerted')
        notify(['student'],'Please meet the HOD to report your event result',message,id);
      else throw Error('Follow-up unavailable.');
      row.followup=target;
      sessionStorage.setItem(store,JSON.stringify(rows));
      return row;
    }
    const allowed = role === 'advisor' && row.status === 'Pending advisor' ? ['Pending HOD','Rejected'] :
      role === 'hod' && ['Pending HOD','Meet HOD'].includes(row.status) ? ['Approved','Rejected','Meet HOD'] : [];
    if (!allowed.includes(body.status)) throw Error('Decision unavailable for this request.');
    row.status = body.status;
    notify(['student','advisor'],row.status==='Pending HOD'?'Advisor approved · awaiting HOD':'OD · '+row.status,
      message+(row.status==='Approved'?' · Meet the HOD on the next weekday after your event.':''),id);
    if (row.status==='Pending HOD') notify(['hod'],'OD ready for review',message,id);
    sessionStorage.setItem(store,JSON.stringify(rows));
    return row;
  }
  throw Error('Application unavailable.');
}
