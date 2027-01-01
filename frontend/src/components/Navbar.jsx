import { showPlacementPrep } from '../features';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import {Identity, ThemeButton} from '../ui/Identity';
import CommandPalette from './CommandPalette';
import Hero360 from './Hero360';
import {motion, useReducedMotion} from 'framer-motion';
import NotificationBell from './NotificationBell';
import client from '../api/client';
import { LayoutDashboard, CalendarClock, CalendarCheck, BookOpen, Trophy, Code2, Briefcase, Users, ClipboardList, SlidersHorizontal, LogOut, Target, UserRound, PanelLeft, ChevronRight, ArrowUpRight, ChevronDown, X, Menu, FileSpreadsheet, UserRoundCog, UsersRound } from 'lucide-react';
import { subscribeAchievementEvents } from '../utils/achievementEvents';


const pages={
  '/admin':()=>import('../pages/Admin'),
  '/updates':()=>import('../pages/Updates'),
  '/students':()=>import('../pages/Students'),
  '/platforms':()=>import('../pages/Platforms'),
  '/leaderboard':()=>import('../pages/Leaderboard'),
  '/profile':()=>import('../pages/Profile'),
};
function preparePage(event) {
  const path=event.target.closest('a')?.pathname?.split('/')[1];
  pages['/'+path]?.().catch(()=>{});
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const drawer=useRef(null);
  const account=useRef(null);
  const reduced=useReducedMotion();
  const [compact,collapse]=useState(()=>localStorage.getItem('rail')==='true');
  const [mobile,resize]=useState(()=>matchMedia('(max-width:760px)').matches);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const media=matchMedia('(max-width:760px)');
    const change=()=>resize(media.matches);
    const close=e=>{
      if(account.current && (e.key==='Escape' || (e.type==='pointerdown'&&!account.current.contains(e.target))))account.current.open=false;
    };
    media.addEventListener('change',change);
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',close);
    return ()=>{
      media.removeEventListener('change',change);
      document.removeEventListener('pointerdown',close);
      document.removeEventListener('keydown',close);
    };
  },[]);
  useEffect(()=>{
    drawer.current?.close();
    if(account.current)account.current.open=false;
  },[location]);

  useEffect(() => {
    const isFaculty = Boolean(user && user.role === 'faculty');
    if (!isFaculty) {
      setPendingCount(0);
      return;
    }

    const refresh=()=>client.get('/achievements/pending/count')
      .then(res => setPendingCount(res.data?.count || 0))
      .catch(() => setPendingCount(0));

    refresh();
    window.addEventListener('demo-expired',refresh);
    const unsubscribe = subscribeAchievementEvents((detail) => {
      const { action, achievement, wasPending } = detail;
      if (action === 'created' && (achievement?.status === 'pending' || !achievement?.verified)) {
        setPendingCount(prev => prev + 1);
      } else if (action === 'approved' || action === 'rejected') {
        setPendingCount(prev => Math.max(0, prev - 1));
      } else if (action === 'deleted' && (wasPending || achievement?.status === 'pending' || achievement?.verified === false)) {
        setPendingCount(prev => Math.max(0, prev - 1));
      }
    });

    return () => {
      window.removeEventListener('demo-expired',refresh);
      unsubscribe();
    };
  }, [user]);


  const student=user.role==='student';
  const head=user.role==='admin'||user.is_hod;
  const role=student?'Student':head?'HOD':'Advisor';
  const profile=student?'/profile/'+user.id:'/admin';
  const main=[
    ['/','Overview',LayoutDashboard,'Home'],
    ['/attendance','Attendance',CalendarCheck,'register leave reports'],
    ['/od','On duty',ClipboardList,'OD requests approvals'],
    ['/timeline','Semester plan',CalendarClock,'calendar timeline exams']
  ];
  const extras=[
    ...student?[
      ['/updates','Opportunities',Briefcase,'internships jobs updates hackathons'],
      ['/career','Career tracker',FileSpreadsheet,'resume applications interview ATS'],
      ['/platforms','Coding profiles',Code2,'platforms LeetCode'],
      ['/teams','Teams',UsersRound],
      ...showPlacementPrep?[['/placement-prep','Placement prep',Target]]:[]
    ]:[
      ['/students','Students',Users,'directory'],
      ...head||user.advising_class&&user.advising_batch?[['/career','Placement analytics',Briefcase,'career applications']]:[],
      ['/admin',head?'Department':'My class',BookOpen,'dashboard administration'],
      ...head?[['/admin?tab=faculty','Teachers',UserRoundCog,'manage faculty']]:[
        ['/admin?tab=approvals','Approvals',ClipboardList,'achievements'],
        ['/admin?tab=marksheets','Marksheets',FileSpreadsheet,'upload marks']
      ]
    ],
    ['/leaderboard','Leaderboard',Trophy,'ranking CGPA']
  ];
  const settings=['/theme','Appearance',SlidersHorizontal,'theme settings'];
  const items=[...main,...extras,settings,...student?[[profile,'My profile',UserRound,'achievements'],['/edit-profile','Edit profile',UserRound]]:[]];
  const path=location.pathname;
  const current=items.find(([p])=>p===path+location.search)||items.find(([p])=>p===path);
  const name=current?.[1]||(path.startsWith('/profile/')?'Student profile':'Overview');
  function signOut(){logout();navigate('/login',{replace:true});}
  function destination([to,label,Icon]){
    const active=current?.[0]===to;
    return <Link key={to} to={to} aria-label={label} title={label} aria-current={active?'page':undefined}
      onClick={()=>drawer.current?.close()} onPointerEnter={preparePage} onFocus={preparePage}>
      {active&&<motion.span className="active-rail" layoutId="activeRail" transition={{duration:reduced?0:.22}}/>}
      <Icon size={19}/><span>{label}</span>
      {to==='/admin?tab=approvals'&&pendingCount>0&&<b>{pendingCount}</b>}
    </Link>;
  }
  const rail=<>
    <div className="rail-title"><Link to="/" aria-label="Inceptron home"><Identity/></Link>
      {mobile&&<button aria-label="Close navigation" className="i-icon" onClick={()=>drawer.current.close()}><X size={20}/></button>}
    </div>
    <nav className="navbar-links" aria-label="Main navigation">
      <small>Workspace</small>{main.map(destination)}
      <small>{student?'Explore':'Management'}</small>{extras.map(destination)}
    </nav>
    <div className="rail-bottom">
      {path==='/' && !mobile&&<div className="rail-cube"><Hero360 theme={theme}/></div>}
      <nav aria-label="Settings">{destination(settings)}</nav>
      <div className="rail-org"><b>SIET</b><span>CSE Department</span></div>
    </div>
  </>;
  return <div className={'shell'+(compact?' collapsed':'')}>
    <a className="skip" href="#workspace">Skip to content</a>
    {mobile?<dialog className="rail" ref={drawer} aria-label="Navigation">{rail}</dialog>:<aside className="rail">{rail}</aside>}
    <header className="topbar">
      <button className="i-icon" aria-label={mobile?'Open navigation':compact?'Expand sidebar':'Collapse sidebar'}
        onClick={()=>{if(mobile)drawer.current.showModal();else{localStorage.setItem('rail',String(!compact));collapse(!compact);}}}>
        {mobile?<Menu size={20}/>:<PanelLeft size={18}/>}
      </button>
      <div className="crumb"><Link to="/">{role}</Link><ChevronRight size={14}/><strong>{name}</strong></div>
      <CommandPalette items={items}/>
      <ThemeButton/>
      <NotificationBell/>
      <div className="top-profile">
        <Link className="user-chip" aria-label={student?'Open my profile':'Open dashboard'} to={profile}>{user.name?.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()||role[0]}</Link>
        <details ref={account}>
          <summary aria-label="Account menu"><span>{user.name}</span><ChevronDown size={15}/></summary>
          <div className="menu-panel"><strong>{user.name}</strong><small>{role} · {user.class||user.advising_class||'CSE'}</small>
            <Link to={profile}>{student?'My profile':'Dashboard'}<ArrowUpRight size={16}/></Link>
            {student&&<Link to="/edit-profile">Edit profile</Link>}
            <Link to="/theme">Appearance</Link>
            <button onClick={signOut}>Sign out<LogOut size={16}/></button>
          </div>
        </details>
      </div>
      <button className="i-icon sign-out" title="Logout" aria-label="Logout" onClick={signOut}><LogOut size={17}/></button>
    </header>
  </div>;
}
