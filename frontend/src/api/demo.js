export const roster = ['Ari','Bea','Cleo','Dara','Eli'].flatMap(first =>
  ['Aster','Brook','Cloud','Dale','Elm'].map(last => first + ' ' + last)
).map((name,index) => ({
  id: 'sample-' + (index+1), user_id: 'sample-' + (index+1), name,
  roll_no: 'DEMO' + String(index+1).padStart(3,'0'), class: 'CSE-A',
  batch: '2025-2029', role: 'student', score: 0, achievement_count: 0,
}));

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
  const student = roster[0];
  const visible = rows.filter(r => role !== 'student' || r.roll_no === student.roll_no);
  const [, , id, file] = path.split('/');
  const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
  if (config.method === 'get' && !id) return visible;
  const row = visible.find(r => r.id === id);
  if (config.method === 'get' && row && file === 'proof') {
    return new Blob([Uint8Array.from(atob(row.proof), c => c.charCodeAt(0))], {type:'application/pdf'});
  }
  if (config.method === 'post' && ['student','advisor'].includes(role)) {
    const day = 86400000, today = Date.parse(new Date().toISOString().slice(0,10));
    const start = Date.parse(body.starts), end = Date.parse(body.ends);
    if (![body.event,body.institution,body.venue].every(s => s?.length >= 3 && /\p{L}.*\p{L}/u.test(s)) ||
        start < today+2*day || start > today+365*day || end < start || end-start > 6*day)
      throw Error('Enter the event, host and venue. Apply 2–365 days ahead for up to seven days.');
    if (visible.some(r => r.event === body.event && r.starts === body.starts)) throw Error('This request already exists.');
    const lead = role === 'student' ? student : roster.find(s=>s.user_id === body.members?.[0]?.user_id);
    if (!lead) throw Error('Select a student for this request.');
    const next = {...body,id:crypto.randomUUID(),student_name:lead.name,roll_no:lead.roll_no,
      section:student.class,batch:student.batch,status:role === 'advisor' ? 'Pending HOD' : 'Pending advisor'};
    sessionStorage.setItem(store,JSON.stringify([next,...rows]));
    return next;
  }
  if (config.method === 'patch' && row) {
    const allowed = role === 'advisor' && row.status === 'Pending advisor' ? ['Pending HOD','Rejected'] :
      role === 'hod' && ['Pending HOD','Meet HOD'].includes(row.status) ? ['Approved','Rejected','Meet HOD'] : [];
    if (!allowed.includes(body.status)) throw Error('Decision unavailable for this request.');
    row.status = body.status;
    sessionStorage.setItem(store,JSON.stringify(rows));
    return row;
  }
  throw Error('Application unavailable.');
}
