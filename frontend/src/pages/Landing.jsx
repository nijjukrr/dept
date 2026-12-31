import Scenes from '../ui/Scenes';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight,CalendarDays,ClipboardCheck,Briefcase,Users,Award,CalendarCheck,ChevronRight,FileText,FileSpreadsheet,Trophy,Code2,GraduationCap,AlertTriangle,Check,RefreshCw} from 'lucide-react';
import {useAuth} from '../contexts/AuthContext';
import client from '../api/client';
import {api, today, rate, dateText, quick} from '../attendance/data';
import {CampusPosts} from '../components/CampusPosts';
import {Trend} from '../attendance/common';
import {showPlacementPrep} from '../features';

const calendarDate=day=>new Date(day+'T12:00:00Z');
const localDay=(day,opts)=>calendarDate(day).toLocaleDateString('en-US',{...opts,timeZone:'Asia/Kolkata'});

function useOverview(user, date){
  const [revision,refresh]=useState(0);
  const [data,update]=useState({});
  useEffect(()=>{
    let live=true;
    const student=user.role==='student';
    const get=path=>client.get(path).then(r=>r.data);
    const readAttendance=async()=>{
      const context=await api('context',{});
      const term=context.terms.find(t=>t.starts<=date&&date<=t.ends);
      if(!term)return null;
      if(student)return api('history',{term:term.id,student:user.id});
      return api('summary',{term:term.id,date,section:context.role==='teacher'?context.section:undefined,page:1,quick:quick[0]});
    };
    const requests={attendance:readAttendance(),requests:get('/od-applications'),plans:get('/timeline'),
      ...(student?{
        academic:get('/academics/me').catch(e=>{if(e.response?.status===404)return null;throw e;}),
        coding:get('/platforms'),achievements:get('/achievements/user/'+user.id)
      }:{stats:get('/admin/overview-stats')})};
    update({});
    for(const [key,request] of Object.entries(requests)){
      request.then(result=>{if(live)update(prev=>({...prev,[key]:result}));})
        .catch(()=>{if(live)update(prev=>({...prev,[key]:null,failed:true}));});
    }
    const renew=()=>refresh(x=>x+1);
    window.addEventListener('demo-expired',renew);
    return ()=>{live=false;window.removeEventListener('demo-expired',renew);};
  },[user.id,user.role,date,revision]);
  return [data,()=>refresh(x=>x+1)];
}

function Heading({title,to,action}){
  return <div className="between board-heading"><h2>{title}</h2>
    {to&&<Link to={to}>{action}<ChevronRight size={15}/></Link>}
  </div>;
}
function Agenda({plans,date}){
  const events=(plans||[]).flatMap(plan=>plan.events.map(e=>({...e,scope:plan.scope})))
    .filter(e=>(e.end||e.start)>=date).sort((a,b)=>a.start.localeCompare(b.start));
  return <section className="board">
    <Heading title="Coming up" to="/timeline" action="Full plan"/>
    {!plans?<Feedback value={plans}/>:events.length?events.slice(0,3).map((e,i)=>
      <Link key={i} className="agenda-row" to="/timeline">
        <time dateTime={e.start}>{localDay(e.start,{month:'short'})}<b>{e.start.slice(-2)}</b></time>
        <span><strong>{e.title}</strong><small>{e.scope} · {e.start<=date?'In progress':localDay(e.start,{weekday:'long'})}{e.end?' – '+dateText(e.end):''}</small></span>
        <ArrowUpRight size={16}/>
      </Link>):<p className="no-items">No upcoming dates on the semester plan.</p>}
  </section>;
}
function Feedback({value}){
  return value===undefined?<div className="skeleton board-load" role="status" aria-label="Loading overview"/>:<p className="no-items">No information available.</p>;
}
function AttendanceSummary({data,student,head}){
  const [compare,toggle]=useState(false);
  const stats=student?data:data?.totals;
  const numbers=student?[['Present',stats?.present],['Absent',stats?.missed],['On duty',stats?.od],['Leaves left',stats?.left]]:
    [['Students',stats?.students],['Present today',stats?.todayPresent],['Absent today',stats?.todayAbsent],['Extended leave',stats?.extended]];
  return <section className="board rollup">
    <Heading title={student?'My attendance':head?'Department attendance':'Class attendance'} to="/attendance" action={student?'View record':head?'Reports':'Mark attendance'}/>
    {!stats?<Feedback value={data}/>:<>
      <div className="board-marks">
        <div className="gauge" style={{'--percent':(stats.percent||0)+'%'}}><b>{rate(stats.percent)}</b><small>Credited</small></div>
        <dl>{numbers.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v??'—'}</dd></div>)}</dl>
      </div>
      {student?<p className={stats.level>=2?'risk-message':'board-note'} role={stats.level>=2?'alert':undefined}>
        {stats.level>=2?<><AlertTriangle size={16}/>{stats.risk} · {stats.left} permitted absences left</>:
          stats.completed?stats.credited+' credited days out of '+stats.completed+' recorded.':'Your percentage appears after the first register is submitted.'}
      </p>:<>
        <button className="board-note" aria-expanded={compare} onClick={()=>toggle(!compare)}>{compare?'Hide trends':head?'Compare classes':'View daily trends'}<ChevronRight size={16}/></button>
        {compare&&<Trend title={head?'Class comparison':'Daily attendance'} data={head?data.classes:data.daily}/>}
      </>}
    </>}
  </section>;
}
function Duty({rows,student,head}){
  const [all,setAll]=useState(false);
  const review=head?['Pending HOD','Meet HOD']:['Pending advisor'];
  const relevant=Array.isArray(rows)?rows.filter(r=>student||all||review.includes(r.status)):[];
  return <section className="board">
    <Heading title={student?'My OD requests':'OD review'} to={student?'/od?tab=my_requests':'/od'} action="View all"/>
    {!student&&<div className="board-toggle">{['Awaiting review','Recent'].map((label,i)=>
      <button key={label} aria-pressed={Boolean(i)===all} onClick={()=>setAll(Boolean(i))}>{label}</button>)}</div>}
    {!rows?<Feedback value={rows}/>:relevant.length?relevant.slice(0,3).map(r=>
      <Link key={r.id} className="agenda-row" to={student?'/od?tab=my_requests':'/od'}>
        <FileText size={20}/><span><strong>{r.event}</strong><small>{student?dateText(r.starts):r.student_name}</small></span>
        <small className="status-label">{r.status}</small>
      </Link>):<div className="no-items">{student?<><ClipboardCheck size={20}/>No OD requests yet. <Link to="/od">Apply for OD</Link></>:<><Check size={18}/>{all?'No requests yet.':'No requests awaiting your review.'}</>}</div>}
  </section>;
}
function Progress({data,user,student,head}){
  const metrics=data.coding?.platforms?.map(p=>p.connection?.metrics).filter(Boolean)||[];
  const totals=metrics.map(m=>m.totalSolved??m.solvedProblems).filter(Number.isFinite);
  const grades=data.academic?.student?.current_cgpa;
  const cards=student?[
    [GraduationCap,'Current CGPA',grades!=null?Number(grades).toFixed(2):'View grades','/profile/'+user.id],
    [Code2,'Coding problems',totals.length?totals.reduce((a,b)=>a+b,0)+' solved':'View profiles','/platforms'],
    [Award,'Achievements',data.achievements?.filter(a=>a.verified||a.status==='approved').length??'View','/profile/'+user.id],
    ...showPlacementPrep?[[Briefcase,'Placement prep','Open','/placement-prep']]:[]
  ]:[
    [Users,'Students',data.stats?.totalStudents??'Directory','/students'],
    [Trophy,'Achievements',data.stats?.totalAchievements??'View','/leaderboard'],
    [GraduationCap,'Academic results','Rankings','/leaderboard?tab=cgpa'],
    head?[Code2,'Coding profiles','Verification','/admin?tab=platforms']:[FileSpreadsheet,'Marksheets','Upload results','/admin?tab=marksheets']
  ];
  return <section className="board">
    <Heading title={student?'My progress':head?'Department overview':'Class overview'}/>
    {cards.map(([Icon,label,value,path])=><Link key={path+label} className="progress-row" to={path}>
      <Icon size={18}/>{label}<b>{value}</b><ChevronRight size={15}/></Link>)}
    {student&&<details className="points"><summary>How scoring works</summary>
      <p>Hackathon podium finishes earn 100, 60 or 40 points. Participation earns 10. Internships earn 40 points for 1–3 months and 70 for longer placements. Projects earn 25, online courses 15 and certifications 10.</p>
    </details>}
  </section>;
}

export default function Landing(){
  const {user}=useAuth();
  const student=user.role==='student';
  const head=user.role==='admin'||user.is_hod;
  const date=today();
  const [data,reload]=useOverview(user,date);
  const hour=Number(new Date().toLocaleString('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Asia/Kolkata'}));
  const greeting=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';
  const name=user.name?.startsWith('Demo ')?(head?'HOD':'Advisor'):user.name?.trim().split(' ')[0];
  const links=[
    ['/attendance',CalendarCheck,student?'Attendance record':head?'Attendance reports':'Take attendance'],
    ['/od',ClipboardCheck,student?'Apply for OD':head?'OD decisions':'Review OD requests'],
    ...(student?[
      ['/updates?tab=internships',Briefcase,'Internships'],['/timeline',CalendarDays,'Timeline']
    ]:[
      ['/timeline',CalendarDays,'Publish semester plan'],
      head?['/admin?tab=faculty',Users,'Manage teachers']:['/admin?tab=approvals',Award,'Verify achievements']
    ])
  ];
  return <main className="home-layout lp-hero">
    <Scenes>
      <span><CalendarDays size={15}/>{localDay(date,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</span>
      <h1>{greeting}, <em>{name}.</em></h1>
      <p className="lp-h1">{student?'Stay curious. Keep building.':head?'Guiding growth. Building leaders.':'Teaching touches eternity'}</p>
      <small>{user.advising_class||user.class||'CSE Department'}{sessionStorage.getItem('SIET_demo_role')?' · Demo':''}</small>
    </Scenes>
    {data.failed&&<button className="board-note" onClick={reload}><RefreshCw size={15}/>Some information could not load. Retry</button>}
    <div className="board-layout">
      <AttendanceSummary data={data.attendance} student={student} head={head}/>
      <section className="board shortcuts"><Heading title="Quick actions"/>
        <div className="lp-ctas">{links.map(([to,Icon,title])=><Link key={to} to={to}><Icon size={20}/>{title}<ArrowUpRight size={15}/></Link>)}</div>
      </section>
      <Duty rows={data.requests} student={student} head={head}/>
      <Agenda plans={data.plans} date={date}/>
      <Progress data={data} user={user} student={student} head={head}/>
    </div>
    {student&&<CampusPosts/>}
  </main>;
}
