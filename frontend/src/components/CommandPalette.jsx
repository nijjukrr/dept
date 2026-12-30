import { showPlacementPrep } from '../features';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, CalendarCheck, Code2, Home, Search, Target, Trophy, UserRound, Users, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function CommandPalette() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  const destinations = useMemo(() => {
    const base = [
      { label: 'Home', detail: 'Your CSE workspace', to: '/', icon: Home },
      { label: 'OD Section', detail: 'Requests, teams, and approvals', to: '/od', icon: CalendarCheck },
      { label: 'Leaderboard', detail: 'Achievements and academics', to: '/leaderboard', icon: Trophy },
    ];
    if (user?.role === 'student') {
      base.push(
        {label:'Semester Timeline',detail:'Classes and exams',to:'/timeline',icon:CalendarCheck},
        {label:'Internships',detail:'Explore opportunities',to:'/updates?tab=internships',icon:Target},
        {label:'My Profile',detail:'Your records and progress',to:'/profile/'+user.id,icon:UserRound},
        {label:'Coding Platforms',detail:'Connect coding profiles',to:'/platforms',icon:Code2}
      );
      if (showPlacementPrep) base.push({label:'Placement Prep',detail:'Practice and HireScore',to:'/placement-prep',icon:Target});
    } else {
      base.push(
        {label:'Publish semester plan',detail:'Upload assessment dates',to:'/timeline',icon:CalendarCheck},
        {label:'Students',detail:'Student directory',to:'/students',icon:Users},
        ...(user?.role==='faculty' && !user.is_hod ? [{label:'Marksheets',detail:'Upload grades',to:'/admin?tab=marksheets',icon:CalendarCheck}] : []),
        user?.role==='admin' || user?.is_hod
          ? {label:'Manage teachers',detail:'Department staff',to:'/admin?tab=faculty',icon:Users}
          : {label:'Verify achievements',detail:'Review student proof',to:'/admin?tab=approvals',icon:Trophy}
      );
    }
    return base;
  }, [user]);

  const matches = destinations.filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(query.toLowerCase().trim()));

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else setQuery('');
  }, [open]);

  const go = (to) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <>
      <button type="button" className="master-command-trigger" onClick={() => setOpen(true)} aria-label="Search portal pages" title="Search pages (Ctrl+K)">
        <Search size={16} /><span>Jump to...</span><kbd>Ctrl K</kbd>
      </button>
      {open && (
        <div className="master-command-backdrop" onMouseDown={() => setOpen(false)}>
          <div className="master-command-dialog" role="dialog" aria-modal="true" aria-label="Search portal pages" onMouseDown={(event) => event.stopPropagation()}>
            <div className="master-command-input-wrap"><Search size={20} /><input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && matches[0]) go(matches[0].to); }} placeholder="Where would you like to go?" aria-label="Search pages" /><button type="button" onClick={() => setOpen(false)} aria-label="Close search"><X size={18} /></button></div>
            <div className="master-command-list">
              <span className="master-command-label">PAGES</span>
              {matches.length ? matches.map(({ label, detail, to, icon: Icon }) => <button type="button" key={to} onClick={() => go(to)}><span className="master-command-icon"><Icon size={19} /></span><span><strong>{label}</strong><small>{detail}</small></span><ArrowUpRight size={17} /></button>) : <p className="master-command-empty">No matching pages.</p>}
            </div>
            <div className="master-command-footer">Press <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</div>
          </div>
        </div>
      )}
    </>
  );
}
