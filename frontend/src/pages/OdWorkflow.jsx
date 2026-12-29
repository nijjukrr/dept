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
  const [filter,setFilter] = useState('All');
  const [search,setSearch] = useState('');
  const waiting = role === 'advisor' ? ['Pending advisor'] : role === 'hod' ? ['Pending HOD','Meet HOD'] : ['Pending advisor','Pending HOD','Meet HOD'];
  const groups = {
    All: rows,
    [role === 'student' ? 'In review' : 'Needs my review']: rows.filter(r=>waiting.includes(r.status)),
    Approved: rows.filter(r=>r.status==='Approved')
  };
  const visible = (groups[filter] || rows).filter(r=>
    [r.student_name,r.event,r.roll_no,r.team_name,r.section].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const date = value => new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  return <section className="od-reviews">
    <div className="od-counts">
      {Object.entries(groups).map(([key,items])=><button key={key} aria-pressed={key===filter} onClick={()=>setFilter(key)}>
        <span>{key}</span><strong>{items.length}</strong>
      </button>)}
    </div>
    <div className="od-tools">
      <input className="form-input" type="search" placeholder="Search by event, student or roll number" value={search} onChange={e=>setSearch(e.target.value)}/>
      {role!=='student' && groups.Approved.length>0 && <button className="btn btn-secondary" onClick={()=>report(groups.Approved)}>Download approved OD attendance report</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!visible.length && !error && <p className="card od-empty">{rows.length ? 'No requests match this view.' : 'No OD applications yet.'}</p>}
    {visible.map(r=><article className="card" key={r.id}>
      <header><h3>{r.event}</h3><b className="badge badge-green">{r.status}</b></header>
      <p>{r.student_name} · {r.roll_no} · {r.section}</p>
      <p>{r.institution} · {r.venue}</p>
      <time>{date(r.starts)}{r.ends !== r.starts && ' – '+date(r.ends)}</time>
      {r.team_name && <p>{r.team_name}</p>}
      {r.members?.length > 1 && <p>{r.members.map(m=>m.name).join(', ')}</p>}
      {r.remarks && <p>{r.remarks}</p>}
      <div>
      <button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>proof(r)}>Download proof</button>
      {role==='advisor'&&r.status==='Pending advisor'&&<><button className="btn btn-primary btn-sm" disabled={busy} onClick={()=>decide(r,'Pending HOD')}>Approve and forward</button><button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>decide(r,'Rejected')}>Reject</button></>}
      {role==='hod'&&['Pending HOD','Meet HOD'].includes(r.status)&&['Approved','Rejected',...(r.status==='Pending HOD'?['Meet HOD']:[])].map(s=><button className={s==='Approved'?'btn btn-primary btn-sm':'btn btn-secondary btn-sm'} disabled={busy} key={s} onClick={()=>decide(r,s)}>{s==='Approved'?'Approve':s==='Rejected'?'Reject':s}</button>)}
      {r.status==='Approved'&&<button className="btn btn-secondary btn-sm" onClick={()=>action(()=>letter(r,demo))}>Download OD letter (PDF)</button>}
    </div></article>)}
  </section>;
}
