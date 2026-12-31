import {CircleCheck, CircleDot, Circle, CircleX} from 'lucide-react';
import {samplePDFs} from '../api/samplePDFs';
import './OdWorkflow.css';
import { useEffect, useState } from 'react';
import client from '../api/client';

function ReviewPath({status}) {
  if(status==='Rejected')return <div className="od-path" data-rejected="true"><CircleX size={16}/>Review closed</div>;
  const stage=status==='Approved'?3:status==='Pending advisor'?1:2;
  return <div className="od-path" aria-label="Approval progress">
    {['Submitted','Advisor','HOD'].map((step,i)=>{
      const Icon=i<stage?CircleCheck:i===stage?CircleDot:Circle;
      return <span className={i<stage?'done':i===stage?'current':''} key={step}>
        <Icon size={16}/>{step}{i===stage?' review':''}
      </span>;
    })}
  </div>;
}
function FollowUp({row,role,update,busy}) {
  const next = new Date(row.ends);
  do { next.setUTCDate(next.getUTCDate()+1); } while ([0,6].includes(next.getUTCDay()));
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  const due=today>=next.toISOString().slice(0,10) && ![0,6].includes(new Date(today).getUTCDay());
  const status=row.followup || 'Due';
  if (status==='Met') return <p>HOD meeting completed</p>;
  return <section className="meeting-note">
    <strong>{role==='student'?'Meet the HOD':'Event result meeting'} · {next.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</strong>
    <p>{role==='student'?'Report your event result during working hours.':status==='Due'?'Awaiting meeting':status}</p>
    {due && role==='hod' && <>
      <button disabled={busy} className="btn btn-primary btn-sm" onClick={()=>update('Met')}>Mark as met</button>
      {status==='Due' && <button disabled={busy} className="btn btn-secondary btn-sm" onClick={()=>update('Advisor alerted')}>Alert advisor</button>}
    </>}
    {due && role==='advisor' && status==='Advisor alerted' && <button disabled={busy} className="btn btn-primary btn-sm" onClick={()=>update('Student reminded')}>Remind student</button>}
  </section>;
}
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
        <span>{role!=='hod' && key==='Approved' ? 'Approved by HOD' : key}</span><strong>{items.length}</strong>
      </button>)}
    </div>
    <div className="od-tools">
      <input className="form-input" type="search" aria-label="Filter requests" placeholder="Search by event, student or roll number" value={search} onChange={e=>setSearch(e.target.value)}/>
      {demo && role==='hod' && !rows.some(r=>r.event==='Sample · Campus innovation day') &&
        <button className="btn btn-secondary" disabled={busy} onClick={()=>action(async()=>{
          const {data}=await client.post(endpoint+'/sample-completed',{proof:samplePDFs.invitation});
          setRows(old=>[data,...old]);
          setFilter('All');
          setSearch('');
        })}>Load past event for follow-up</button>}
      {role!=='student' && groups.Approved.length>0 && <button className="btn btn-secondary" onClick={()=>report(groups.Approved)}>Download approved OD attendance report</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {!visible.length && !error && <p className="card od-empty">{rows.length ? 'No requests match this view.' : 'No OD applications yet.'}</p>}
    {visible.map(r=><article className="card" key={r.id}>
      <header><h3>{r.event}</h3><b className="badge badge-green">{role!=='hod' && r.status==='Approved' ? 'Approved by HOD' : r.status}</b></header>
      <ReviewPath status={r.status}/>
      <p>{r.student_name} · {r.roll_no} · {r.section}</p>
      <p>{r.institution} · {r.venue}</p>
      <time>{date(r.starts)}{r.ends !== r.starts && ' – '+date(r.ends)}</time>
      {r.team_name && <p>{r.team_name}</p>}
      {r.members?.length > 1 && <p>{r.members.map(m=>m.name).join(', ')}</p>}
      {r.remarks && <p>{r.remarks}</p>}
      {r.status==='Approved' && <FollowUp row={r} role={role} busy={busy} update={followup=>action(async()=>{
        const {data}=await client.patch(endpoint+'/'+r.id+'/followup',{followup});
        setRows(old=>old.map(item=>item.id===r.id?data:item));
      })}/>}
      <div>
      <button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>proof(r)}>Download proof</button>
      {role==='advisor'&&r.status==='Pending advisor'&&<><button className="btn btn-primary btn-sm" disabled={busy} onClick={()=>decide(r,'Pending HOD')}>Approve and forward</button><button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>decide(r,'Rejected')}>Reject</button></>}
      {role==='hod'&&['Pending HOD','Meet HOD'].includes(r.status)&&['Approved','Rejected',...(r.status==='Pending HOD'?['Meet HOD']:[])].map(s=><button className={s==='Approved'?'btn btn-primary btn-sm':'btn btn-secondary btn-sm'} disabled={busy} key={s} onClick={()=>decide(r,s)}>{s==='Approved'?'Approve':s==='Rejected'?'Reject':s}</button>)}
      {r.status==='Approved'&&<button className="btn btn-secondary btn-sm" onClick={()=>action(()=>letter(r,demo))}>Download OD letter (PDF)</button>}
    </div></article>)}
  </section>;
}
