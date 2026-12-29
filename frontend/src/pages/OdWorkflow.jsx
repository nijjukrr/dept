import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import client from '../api/client';
import './OdWorkflow.css';

const roster = ['Ari','Bea','Cleo','Dara','Eli'].flatMap(first =>
  ['Aster','Brook','Cloud','Dale','Elm'].map(last => first+' '+last)
).map((name,i)=>({name,roll_no:'DEMO'+String(i+1).padStart(3,'0')}));
const store = 'inceptron-fictional-od-v1';
const readDemo = () => JSON.parse(sessionStorage.getItem(store) || '[]');
const roles = ['student','advisor','hod'];
function saveFile(blob,name) {
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function letter(row,demo) {
  const {jsPDF}=await import('jspdf');
  const doc=new jsPDF();
  const lines=[demo?'FICTIONAL DEMO - OD LETTER':'ON-DUTY APPROVAL LETTER',row.student_name+' / '+row.roll_no,
    row.section+' / '+row.batch,'Event: '+row.event,'Institution: '+row.institution,'Venue: '+row.venue,
    'Approved dates: '+row.starts+' to '+row.ends,'Reference: '+row.id];
  doc.setFontSize(13); doc.text(doc.splitTextToSize(lines.join('\n\n'),170),20,25);
  doc.save('OD-'+row.id+'.pdf');
}
function report(rows) {
  const escape=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const table=[['Student','Roll number','Class','Event','From','Through','Approval reference'],
    ...rows.map(r=>[r.student_name,r.roll_no,r.section,r.event,r.starts,r.ends,r.id])];
  saveFile(new Blob([table.map(line=>line.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'approved-od-attendance.csv');
}
function encode(file) {
  return new Promise((resolve,reject)=>{const reader=new FileReader(); reader.onload=()=>resolve(reader.result.split(',')[1]); reader.onerror=reject; reader.readAsDataURL(file);});
}
export default function OdWorkflow({demo=false}) {
  const {user}=useAuth(), params=useParams();
  const role=demo?params.role:user?.role==='student'?'student':user?.is_hod||user?.role==='admin'?'hod':'advisor';
  const [student,setStudent]=useState(0), [rows,setRows]=useState([]), [error,setError]=useState(''), [busy,setBusy]=useState(false);
  const endpoint='/od-applications';
  useEffect(()=>{
    let active=true;
    async function load(){
      try { const data=demo?readDemo():(await client.get(endpoint)).data; if(active)setRows(data); }
      catch {if(active)setError('Could not load OD applications.');}
    }
    load(); const timer=demo?null:setInterval(load,15000);
    return ()=>{active=false;clearInterval(timer);};
  },[demo]);
  function persist(next){sessionStorage.setItem(store,JSON.stringify(next));setRows(next);}
  async function action(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.response?.data?.error || e.message || 'Please retry.');}finally{setBusy(false);}}
  async function submit(e){
    e.preventDefault(); const form=e.currentTarget, fields=Object.fromEntries(new FormData(form));
    await action(async()=>{
      if (![fields.event,fields.institution,fields.venue].every(s=>s.trim().length>=3 && /\p{L}.*\p{L}/u.test(s))) throw Error('Enter an event, institution and venue using words.');
      const today=Date.parse(new Date().toISOString().slice(0,10)), start=Date.parse(fields.starts), end=Date.parse(fields.ends);
      if(start<today+2*86400000 || start>today+365*86400000 || end<start || end-start>6*86400000) throw Error('Apply 2–365 days ahead for up to seven days.');
      const file=fields.proof;
      if(file.size>1048576 || await file.slice(0,5).text()!=='%PDF-') throw Error('Choose a PDF invitation up to 1 MB.');
      fields.proof=await encode(file);
      if(demo){
        const existing=readDemo(), identity=roster[student];
        if(existing.some(r=>r.roll_no===identity.roll_no && r.starts===fields.starts && r.event===fields.event)) throw Error('This application already exists.');
        persist([{...fields,id:crypto.randomUUID(),student_name:identity.name,roll_no:identity.roll_no,section:'Demo A',batch:'Demo cohort',status:'Pending advisor'},...existing]);
      }else {const {data}=await client.post(endpoint,fields);setRows(old=>[data,...old]);}
      form.reset();
    });
  }
  function decide(row,status){return action(async()=>{
    if(demo) persist(readDemo().map(r=>r.id===row.id?{...r,status}:r));
    else {const {data}=await client.patch(endpoint+'/'+row.id,{status});setRows(old=>old.map(r=>r.id===row.id?data:r));}
  });}
  function proof(row){return action(async()=>{
    const blob=demo?new Blob([Uint8Array.from(atob(row.proof),c=>c.charCodeAt(0))],{type:'application/pdf'}):(await client.get(endpoint+'/'+row.id+'/proof',{responseType:'blob'})).data;
    saveFile(blob,'invitation.pdf');
  });}
  if(!roles.includes(role)) return <Link to="/login">Choose a role</Link>;
  const visible=rows.filter(r=>!demo||role!=='student'||r.roll_no===roster[student].roll_no);
  const approved=visible.filter(r=>r.status==='Approved');
  return <main className="od-work"><header><p>{demo?'Fictional demo · '+role:role} workspace</p><h1>On-duty applications</h1></header>
    {demo && <nav aria-label="Demo roles">{roles.map(r=><Link key={r} to={'/demo/od/'+r} aria-current={role===r?'page':undefined}>{r.toUpperCase()}</Link>)} <Link to="/login">Exit demo</Link></nav>}
    {demo && <p>25 fictional students. Use a sample PDF. Requests stay in this browser tab as you switch roles.</p>}
    {error && <p role="alert">{error}</p>}
    {role==='student' && <form onSubmit={submit} className="card"><h2>Apply for OD</h2>
      {demo && <label>Demo student<select value={student} onChange={e=>setStudent(Number(e.target.value))}>{roster.map((r,i)=><option key={r.roll_no} value={i}>{r.name} · {r.roll_no}</option>)}</select></label>}
      {[['event','Event'],['institution','Host institution'],['venue','Venue'],['starts','First day','date'],['ends','Last day','date']].map(([name,label,type])=><label key={name}>{label}<input required name={name} type={type||'text'} maxLength={150}/></label>)}
      <label>Invitation or brochure (PDF, up to 1 MB)<input required type="file" name="proof" accept="application/pdf"/></label>
      <button className="btn btn-primary" disabled={busy}>Submit to advisor</button></form>}
    <h2>{role==='student'?'My applications':'Review applications'}</h2>
    {role!=='student' && <button className="btn btn-secondary" disabled={!approved.length} onClick={()=>report(approved)}>Download approved OD attendance report</button>}
    {!visible.length && <p>No applications yet.</p>}
    {visible.map(r=><article className="card" key={r.id}><strong>{r.event}</strong><p>{r.student_name} · {r.roll_no} · {r.section}</p><p>{r.institution} · {r.venue} · {r.starts} to {r.ends}</p><b>{r.status}</b><div>
      <button disabled={busy} onClick={()=>proof(r)}>Download proof</button>
      {role==='advisor'&&r.status==='Pending advisor'&&<><button disabled={busy} onClick={()=>decide(r,'Pending HOD')}>Approve and forward</button><button disabled={busy} onClick={()=>decide(r,'Rejected')}>Reject</button></>}
      {role==='hod'&&['Pending HOD','Meet HOD'].includes(r.status)&&['Approved','Rejected',...(r.status==='Pending HOD'?['Meet HOD']:[])].map(s=><button disabled={busy} key={s} onClick={()=>decide(r,s)}>{s==='Approved'?'Approve':s==='Rejected'?'Reject':s}</button>)}
      {r.status==='Approved'&&<button onClick={()=>action(()=>letter(r,demo))}>Download OD letter (PDF)</button>}
    </div></article>)}
    {!demo && <Link to="/od/history">Previous requests and team OD</Link>}
  </main>;
}
