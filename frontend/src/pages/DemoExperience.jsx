import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BarChart3, CalendarCheck, CheckCircle2,
  ChevronRight, GraduationCap, LockKeyhole, Shield, Sparkles,
  Target, Trophy, Users
} from 'lucide-react';
import SwitchMode from '../components/ui/switch-mode';

const ROLES = {
  hod: {
    label: 'HOD', icon: Shield, title: 'The full department, in focus.',
    description: 'See how the HOD reviews requests, follows student progress, and keeps every class moving.',
    identity: 'Dr. Avery Rao', scope: 'CSE Department',
    metrics: [['311', 'Students'], ['5', 'Class advisors'], ['6', 'ODs to review'], ['58%', 'Placement ready']],
    focus: [
      { icon: CalendarCheck, title: 'Review forwarded ODs', detail: 'Six requests are waiting for a final decision.', tab: 'od' },
      { icon: BarChart3, title: 'See placement trends', detail: 'Compare readiness across all five sections.', tab: 'placement' },
    ],
    requests: [
      ['ByteForge', 'Campus Hackathon', 'CSE-A', 'Awaiting HOD review', 'Advisor approved'],
      ['Circuit Crew', 'Innovation Expo', 'CSE-C', 'Awaiting HOD review', 'Advisor approved'],
      ['Team Orion', 'Research Workshop', 'CSE-E', 'Meet HOD', 'Discussion requested'],
    ],
    placement: [['CSE-A', 68], ['CSE-B', 57], ['CSE-C', 62], ['CSE-D', 51], ['CSE-E', 54]],
  },
  advisor: {
    label: 'Advisor', icon: GraduationCap, title: 'Your class, moving forward.',
    description: 'Review team requests, support students, and spot who needs help before placement season.',
    identity: 'Prof. Maya Iyer', scope: 'Class Advisor · CSE-A',
    metrics: [['62', 'Students'], ['3', 'ODs to review'], ['41', 'Profiles connected'], ['68%', 'Placement ready']],
    focus: [
      { icon: CalendarCheck, title: 'Check team requests', detail: 'Three student teams need your review.', tab: 'od' },
      { icon: Target, title: 'Coach the class', detail: 'Find the students closest to the next milestone.', tab: 'placement' },
    ],
    requests: [
      ['ByteForge', 'Campus Hackathon', '4 students', 'Pending advisor', 'Review team and dates'],
      ['Pixel Pioneers', 'Design Sprint', '3 students', 'Pending advisor', 'Review team and dates'],
      ['Data Trail', 'AI Symposium', '5 students', 'Ready for HOD', 'Advisor approved'],
    ],
    placement: [['Coding practice', 72], ['Projects', 64], ['Certifications', 59], ['Communication', 76]],
  },
  student: {
    label: 'Student', icon: Users, title: 'Every step counts.',
    description: 'Build a team, request OD, connect coding profiles, and turn daily practice into placement progress.',
    identity: 'Alex Morgan', scope: 'Student · CSE-A',
    metrics: [['72', 'HireScore'], ['2', 'OD requests'], ['4', 'Coding platforms'], ['18', 'Problems solved']],
    focus: [
      { icon: CalendarCheck, title: 'Track your OD', detail: 'Follow your team request from advisor to HOD.', tab: 'od' },
      { icon: Target, title: 'Plan your practice', detail: 'See the next steps toward placement readiness.', tab: 'placement' },
    ],
    requests: [
      ['ByteForge', 'Campus Hackathon', '4 teammates', 'With advisor', 'Submitted this week'],
      ['Pixel Pioneers', 'Design Sprint', '3 teammates', 'Approved', 'Ready for event'],
    ],
    placement: [['Problem solving', 72], ['Projects', 66], ['Platform activity', 81], ['Interview prep', 48]],
  },
};

const TABS = [
  { id: 'overview', label: 'Overview', icon: Sparkles },
  { id: 'od', label: 'OD workflow', icon: CalendarCheck },
  { id: 'placement', label: 'Placement', icon: Target },
];

export default function DemoExperience() {
  const [params, setParams] = useSearchParams();
  const role = Object.hasOwn(ROLES, params.get('role')) ? params.get('role') : 'student';
  const tab = TABS.some((item) => item.id === params.get('tab')) ? params.get('tab') : 'overview';
  const [selectedRequest, setSelectedRequest] = useState(0);
  const data = ROLES[role];
  const RoleIcon = data.icon;

  const changeRole = (nextRole) => {
    setSelectedRequest(0);
    setParams({ role: nextRole, tab: 'overview' });
  };
  const changeTab = (nextTab) => {
    setSelectedRequest(0);
    setParams({ role, tab: nextTab });
  };

  return (
    <div className="demo-page">
      <header className="demo-header">
        <Link to="/login" className="demo-brand"><img src="/inceptron-logo.png" alt="" /><span>SIET <strong>Inceptron</strong></span></Link>
        <div className="demo-header-actions"><span className="demo-readonly"><LockKeyhole size={13} /> Read-only sample data</span><SwitchMode width={64} height={32} /><Link to="/login" className="demo-exit"><ArrowLeft size={15} /> Sign in</Link></div>
      </header>

      <main className="demo-main">
        <div className="demo-intro"><span className="demo-eyebrow">INTERACTIVE ROLE WALKTHROUGH</span><h1>See Inceptron from<br /><em>every perspective.</em></h1><p>Choose a role, explore the workflow, and switch views at any time.</p></div>
        <div className="demo-role-grid" role="group" aria-label="Choose a demo role">
          {Object.entries(ROLES).map(([key, item]) => {
            const Icon = item.icon;
            return <button type="button" key={key} className={`demo-role ${role === key ? 'active' : ''}`} onClick={() => changeRole(key)} aria-pressed={role === key}><Icon size={22} /><span><strong>{item.label}</strong><small>{key === 'hod' ? 'Department view' : key === 'advisor' ? 'Class view' : 'Personal view'}</small></span><ChevronRight size={17} /></button>;
          })}
        </div>

        <section className="demo-workspace" aria-label={`${data.label} demo workspace`}>
          <div className="demo-workspace-top"><div className="demo-identity"><span className="demo-identity-icon"><RoleIcon size={22} /></span><div><small>VIEWING AS {data.label.toUpperCase()}</small><strong>{data.identity}</strong><span>{data.scope}</span></div></div><span className="demo-sample-tag">Sample workspace</span></div>
          <div className="demo-workspace-hero"><div><span className="demo-eyebrow">{data.label.toUpperCase()} DASHBOARD</span><h2>{data.title}</h2><p>{data.description}</p></div><div className="demo-hero-mark" aria-hidden="true"><RoleIcon size={82} strokeWidth={1.1} /></div></div>
          <div className="demo-tabs" role="tablist" aria-label="Explore demo section">{TABS.map(({ id, label, icon: Icon }) => <button type="button" role="tab" aria-selected={tab === id} key={id} className={tab === id ? 'active' : ''} onClick={() => changeTab(id)}><Icon size={16} />{label}</button>)}</div>

          {tab === 'overview' && <div className="demo-section">
            <div className="demo-metric-grid">{data.metrics.map(([value, label]) => <div className="demo-metric" key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
            <div className="demo-overview-grid"><div className="demo-panel"><div className="demo-panel-heading"><span className="demo-eyebrow">NEXT BEST ACTIONS</span><h3>Start where it matters.</h3></div>{data.focus.map(({ icon: Icon, title, detail, tab: nextTab }) => <button type="button" className="demo-focus-row" key={title} onClick={() => changeTab(nextTab)}><span><Icon size={20} /></span><span><strong>{title}</strong><small>{detail}</small></span><ArrowRight size={17} /></button>)}</div><div className="demo-panel demo-story"><span className="demo-eyebrow">THE CONNECTED JOURNEY</span><h3>One portal. Clear progress.</h3><p>Requests move through the right people, while coding activity and academic progress stay visible in one place.</p><div><span><CheckCircle2 size={17} /> Role-based workflows</span><span><CheckCircle2 size={17} /> Progress at a glance</span><span><CheckCircle2 size={17} /> Focused next steps</span></div></div></div>
          </div>}

          {tab === 'od' && <div className="demo-section"><div className="demo-section-heading"><div><span className="demo-eyebrow">ON-DUTY WORKFLOW</span><h3>{role === 'student' ? 'Follow every request.' : 'Review with context.'}</h3></div><p>Select a request to see how it moves through the portal.</p></div><div className="demo-detail-grid"><div className="demo-request-list">{data.requests.map((request, index) => <button type="button" key={request[0]} className={`demo-request ${selectedRequest === index ? 'active' : ''}`} onClick={() => setSelectedRequest(index)}><span className="demo-request-symbol"><CalendarCheck size={19} /></span><span><strong>{request[0]}</strong><small>{request[1]} · {request[2]}</small></span><span className="demo-request-status">{request[3]}</span></button>)}</div><div className="demo-panel demo-request-detail"><span className="demo-eyebrow">REQUEST PREVIEW</span><h3>{data.requests[selectedRequest]?.[0]}</h3><p>{data.requests[selectedRequest]?.[1]} · {data.requests[selectedRequest]?.[2]}</p><div className="demo-step"><CheckCircle2 size={18} /><span>Team and event details submitted</span></div><div className="demo-step"><CheckCircle2 size={18} /><span>{data.requests[selectedRequest]?.[4]}</span></div><div className="demo-step upcoming"><CalendarCheck size={18} /><span>{data.requests[selectedRequest]?.[3]}</span></div><div className="demo-preview-note"><LockKeyhole size={16} /> This walkthrough shows the decision path without submitting or changing a request.</div></div></div></div>}

          {tab === 'placement' && <div className="demo-section"><div className="demo-section-heading"><div><span className="demo-eyebrow">PLACEMENT TRACKER</span><h3>Progress you can act on.</h3></div><p>{role === 'student' ? 'Your next steps toward interview readiness.' : 'A clear snapshot of strengths and support needs.'}</p></div><div className="demo-placement-grid"><div className="demo-panel"><div className="demo-panel-heading"><h3>{role === 'hod' ? 'Readiness by section' : role === 'advisor' ? 'Class skill signals' : 'Your skill signals'}</h3></div>{data.placement.map(([label, value]) => <div className="demo-progress" key={label}><div><strong>{label}</strong><span>{value}%</span></div><div className="demo-progress-track"><span style={{ width: `${value}%` }} /></div></div>)}</div><div className="demo-panel demo-placement-callout"><span className="demo-eyebrow">WHAT THIS UNLOCKS</span><Trophy size={42} /><h3>Turn signals into support.</h3><p>{role === 'student' ? 'See the skills to practice next, track your work, and watch your readiness grow.' : 'Spot patterns early and guide each student toward a practical next step.'}</p><button type="button" onClick={() => changeTab('od')}>Explore OD workflow <ArrowRight size={16} /></button></div></div></div>}
        </section>
        <p className="demo-disclaimer">This is a guided demonstration using fictional sample records. Live records and actions require an authorized account.</p>
      </main>
    </div>
  );
}
