import './OdWorkflow.css';
import { useEffect, useState } from 'react';
import client from '../api/client';
function saveFile(blob,name) {
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function letter(row,demo) {
  const {jsPDF}=await import('jspdf');
  const doc=new jsPDF();
  const lines=[demo?'FICTIONAL DEMO - OD LETTER':'ON-DUTY APPROVAL LETTER',row.student_name+' / '+row.roll_no,
    row.section+' / '+row.batch,'Event: '+row.event,'Institution: '+row.institution,'Venue: '+row.venue,
    'Approved dates: '+row.starts+' to '+row.ends,'Reference: '+row.id, ...(row.members?.length > 1 ? row.members.map(m=>m.name+' / '+m.roll_no) : [])];
  doc.setFontSize(13); doc.text(doc.splitTextToSize(lines.join('\n\n'),170),20,25);
  doc.save('OD-'+row.id+'.pdf');
}
function report(rows) {
  const escape=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const table=[['Student','Roll number','Class','Event','From','Through','Approval reference'],
    ...rows.flatMap(r=>(r.members?.length ? r.members : [{name:r.student_name,roll_no:r.roll_no}]).map(m=>[m.name,m.roll_no,r.section,r.event,r.starts,r.ends,r.id]))];
  saveFile(new Blob([table.map(line=>line.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'approved-od-attendance.csv');
}
export default function OdReviews({user}) {
  const role = user.role === 'student' ? 'student' : user.is_hod || user.role === 'admin' ? 'hod' : 'advisor';
  const demo = Boolean(sessionStorage.getItem('SIET_demo_role'));
  const [rows,setRows]=useState([]), [error,setError]=useState(''), [busy,setBusy]=useState(false);
  const endpoint='/od-applications';
  useEffect(() => {
    let active = true;
    async function load() {
      try { const {data} = await client.get(endpoint); if(active) setRows(data); }
      catch { if(active) setError('Could not load individual OD requests.'); }
    }
    load();
    const timer = setInterval(load,15000);
    return () => { active=false; clearInterval(timer); };
  },[]);
  async function action(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.response?.data?.error || e.message || 'Please retry.');}finally{setBusy(false);}}
  function decide(row,status){return action(async()=>{
    {const {data}=await client.patch(endpoint+'/'+row.id,{status});setRows(old=>old.map(r=>r.id===row.id?data:r));}
  });}
  function proof(row){return action(async()=>{
    const blob=(await client.get(endpoint+'/'+row.id+'/proof',{responseType:'blob'})).data;
    saveFile(blob,'invitation.pdf');
  });}
  const visible=rows;
  const approved=rows.filter(r=>r.status==='Approved');
  if (!rows.length && !error) return null;
  return <section className="od-reviews"><h2>{demo ? 'OD requests' : 'Individual OD requests'}</h2>
    {error && <p role="alert">{error}</p>}
    {role!=='student' && <button className="btn btn-secondary" disabled={!approved.length} onClick={()=>report(approved)}>Download approved OD attendance report</button>}
    {!visible.length && <p>No applications yet.</p>}
    {visible.map(r=><article className="card" key={r.id}><strong>{r.event}</strong>{r.team_name && <p>{r.team_name}</p>}{r.members?.length > 1 && <p>{r.members.map(m=>m.name).join(', ')}</p>}{r.remarks && <p>{r.remarks}</p>}<p>{r.student_name} · {r.roll_no} · {r.section}</p><p>{r.institution} · {r.venue} · {r.starts} to {r.ends}</p><b>{r.status}</b><div>
      <button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>proof(r)}>Download proof</button>
      {role==='advisor'&&r.status==='Pending advisor'&&<><button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>decide(r,'Pending HOD')}>Approve and forward</button><button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>decide(r,'Rejected')}>Reject</button></>}
      {role==='hod'&&['Pending HOD','Meet HOD'].includes(r.status)&&['Approved','Rejected',...(r.status==='Pending HOD'?['Meet HOD']:[])].map(s=><button className="btn btn-secondary btn-sm" disabled={busy} key={s} onClick={()=>decide(r,s)}>{s==='Approved'?'Approve':s==='Rejected'?'Reject':s}</button>)}
      {r.status==='Approved'&&<button className="btn btn-secondary btn-sm" onClick={()=>action(()=>letter(r,demo))}>Download OD letter (PDF)</button>}
    </div></article>)}
  </section>;
}
