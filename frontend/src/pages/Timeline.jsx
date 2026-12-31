import SampleFile from '../components/SampleFile';
import {useEffect, useState} from 'react';
import {CalendarDays, FileUp, Plus, Trash2} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext';
import client from '../api/client';
import './Timeline.css';

const format = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const display = day => format.format(new Date(day));
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
const chronological = (a,b) => a.start.localeCompare(b.start);

function Schedule({schedule}) {
  const day = today();
  const next = schedule.events.findIndex(e=>(e.end || e.start) >= day);
  const [upcoming,filter]=useState(false);
  const completed=schedule.events.filter(e=>(e.end||e.start)<day).length;
  return <section className="card semester-sheet">
    <small>{schedule.scope}</small>
    <h2>{schedule.title}</h2>
    <progress aria-label="Milestones completed" value={completed} max={schedule.events.length||1}/>
    <div className="between plan-tools">
      <p>{completed} of {schedule.events.length} milestones completed</p>
      <button className="btn btn-secondary btn-sm" aria-pressed={upcoming} onClick={()=>filter(!upcoming)}>
        {upcoming?'Show all':'Upcoming only'}
      </button>
    </div>
    {upcoming&&next===-1&&<p>No upcoming dates on this plan.</p>}
    <ol>
      {schedule.events.map((item,index) => {
        const active = next === index;
        const complete = (item.end || item.start) < day;
        if(upcoming&&complete)return null;
        return <li key={index} className={active ? 'current' : complete ? 'past' : ''} style={{animationDelay:Math.min(index,8)*65+'ms'}}>
          <time dateTime={item.start}>{display(item.start)}{item.end && item.end !== item.start && ' – '+display(item.end)}</time>
          <strong>{item.title}</strong>
          {active && <span>{item.start <= day ? 'In progress' : 'Up next'}</span>}
        </li>;
      })}
    </ol>
  </section>;
}

export default function Timeline() {
  const {user} = useAuth();
  const staff = ['admin','faculty'].includes(user.role);
  const scope = user.is_hod || user.role === 'admin' ? 'Department' : 'Class';
  const [schedules,setSchedules] = useState([]);
  const [draft,setDraft] = useState(null);
  const [busy,setBusy] = useState('Loading schedules…');
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  useEffect(()=>{
    let active = true;
    client.get('/timeline').then(({data})=>{ if(active) setSchedules(data); })
      .catch(()=>{ if(active) setError('Could not load the semester timeline.'); })
      .finally(()=>{ if(active) setBusy(''); });
    return ()=>{active=false;};
  },[]);

  async function read(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setMessage('');
    setError('');
    setBusy('Opening the schedule…');
    try {
      const {extractSchedule} = await import('../api/scheduleReader');
      const result = await extractSchedule(file,setBusy);
      setDraft(result);
      if (!result.events.length) setMessage('No milestones recognized. Enter dates below or choose another PDF.');
    } catch (e) {
      setError(e.message?.startsWith('Choose a') ? e.message : 'Unable to read this PDF. Try an unlocked, clear scan.');
    } finally {setBusy('');}
  }

  async function publish(event) {
    event.preventDefault();
    setBusy('Publishing…');
    setMessage('');
    setError('');
    try {
      const events = [...draft.events].sort(chronological);
      const {data} = await client.put('/timeline',{title:draft.title,events});
      setSchedules(previous=>[data,...previous.filter(s=>s.scope !== scope)]);
      setDraft(null);
      setMessage('Timeline published.');
    } catch {setError('Publishing failed. Your draft is still available.');}
    finally {setBusy('');}
  }

  function update(index,field,value) {
    const events = draft.events.map((row,i)=>i===index ? {...row,[field]:value} : row);
    setDraft({...draft,events});
  }

  return <main className="page-content semester">
    <div className="container">
      <h1 className="section-title"><CalendarDays aria-hidden="true"/> Semester Timeline</h1>
      {staff && <section className="card semester-editor">
        <h2><FileUp size={20}/> Assessment schedule</h2>
        <p>Choose a PDF to review dates before publishing to {scope === 'Class' ? user.advising_class : 'the department'}.</p>
        <input id="sample-schedule" aria-label="Schedule PDF" type="file" accept=".pdf,application/pdf" disabled={!!busy} onChange={read}/>
        <SampleFile kind="schedule" target="#sample-schedule"/>
        {draft && <form onSubmit={publish}>
          <h3>Review milestones</h3>
          <p>Check the dates against the PDF. Add any missing events and remove staff-only deadlines.</p>
          <label>Semester title<input required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          {draft.events.map((item,i)=><div className="semester-row" key={i}>
            <label>Milestone<input required maxLength={120} value={item.title} onChange={e=>update(i,'title',e.target.value)}/></label>
            <label>Date<input required type="date" value={item.start} onChange={e=>update(i,'start',e.target.value)}/></label>
            <label>End (optional)<input type="date" min={item.start} value={item.end} onChange={e=>update(i,'end',e.target.value)}/></label>
            <button type="button" aria-label={'Remove '+item.title} className="btn btn-secondary" onClick={()=>setDraft({...draft,events:draft.events.filter((_,j)=>i!==j)})}><Trash2 size={16}/></button>
          </div>)}
          <button className="btn btn-secondary" type="button" onClick={()=>setDraft({...draft,events:[...draft.events,{title:'',start:'',end:''}]})}><Plus size={16}/> Add milestone</button>
          {schedules.some(s=>s.scope===scope) && <p>Publishing replaces the current {scope.toLowerCase()} schedule.</p>}
          <button type="submit" className="btn btn-primary" disabled={!!busy || !draft.events.length}>Publish timeline</button>
          <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={()=>setDraft(null)}>Discard draft</button>
        </form>}
      </section>}
      {(busy || message) && <p role="status">{busy || message}</p>}
      {error && <p role="alert">{error}</p>}
      {!busy && !error && !draft && !schedules.length && <p className="card semester-sheet">No semester dates have been published yet.</p>}
      {schedules.map(schedule=><Schedule key={schedule.scope} schedule={schedule}/>)}
    </div>
  </main>;
}
