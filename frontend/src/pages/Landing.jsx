import { useTheme } from '../contexts/ThemeContext';
import AttendanceLink from '../attendance/AttendanceLink';
import Hero360 from '../components/Hero360';
import { showPlacementPrep } from '../features';
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import ScoreBadge from '../components/ScoreBadge';
import { useAuth } from '../contexts/AuthContext';

import AchieversCarousel from '../components/ui/achievers-carousel';
import MarqueeSection from '../components/ui/marquee-section';
import LearnersPhotoMarquee from '../components/ui/LearnersPhotoMarquee';
import { CampusPosts } from '../components/CampusPosts';
import { Users, Award, Trophy, Briefcase, Star, Zap, BookOpen, Rocket, Medal, CalendarCheck, ArrowUpRight, GraduationCap, FileSpreadsheet, ClipboardCheck, CalendarDays } from 'lucide-react';

const RANK_ICONS = [
  <Medal size={18} color="#B45309" strokeWidth={2.5} style={{ display: 'inline' }} />,
  <Medal size={18} color="#4B5563" strokeWidth={2.5} style={{ display: 'inline' }} />,
  <Medal size={18} color="#92400E" strokeWidth={2.5} style={{ display: 'inline' }} />,
  '4', '5'
];

function AnimatedNumber({ target, duration = 1400 }) {
  const [current, setCurrent] = useState(0);
  const ref = useRef(null);
  const observed = useRef(false);

  useEffect(() => {
    observed.current = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !observed.current) {
        observed.current = true;
        const start = Date.now();
        const tick = () => {
          const elapsed = Date.now() - start;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          setCurrent(Math.floor(eased * target));
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.3 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target, duration]);

  return <span ref={ref}>{current.toLocaleString()}</span>;
}

function AchievementCarousel({ topStudents }) {
  return (
    <div className="lp-carousel">
      <AchieversCarousel achievers={topStudents} />
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const {theme} = useTheme();
  const student = user.role === 'student';
  const hod = user.role === 'admin' || user.is_hod;
  const [stats, setStats] = useState({ totalStudents: 0, totalAchievements: 0, totalHackathonWins: 0, totalInternships: 0 });
  const [topStudents, setTopStudents] = useState([]);

  useEffect(() => {
    Promise.all([
      client.get('/leaderboard/stats'),
      client.get('/leaderboard/top'),
    ]).then(([s, t]) => {
      setStats(s.data || { totalStudents: 0, totalAchievements: 0, totalHackathonWins: 0, totalInternships: 0 });
      setTopStudents(Array.isArray(t.data) ? t.data.filter(s => s.score > 0) : []);
    }).catch(() => {});
  }, []);

  return (
    <div className="lp">

      {/* ── Hero ─────────────────────────────── */}
      <section className="lp-hero">
        <div className="container">
          <div className="lp-hero-inner animate-fadeInUp">
            <div className="lp-hero-logo-col">
              <Hero360 theme={theme}/>
            </div>
            <div className="lp-hero-text">
              <span className="master-hero-index">SIET · COMPUTER SCIENCE &amp; ENGINEERING</span>
              <h1 className="lp-h1">{student ? 'Stay curious. Keep building.' : hod ? 'Guiding growth. Building leaders.' : 'Teaching touches eternity'}</h1>
              <p className="lp-sub">{student ? 'Check your OD requests, semester dates and campus events.' : hod ? 'Decide OD requests, track follow-ups and publish department semester dates.' : 'Review class OD requests, verify achievements and publish your class semester plan.'}</p>
              <div className="lp-ctas">
                <AttendanceLink user={user} />
                {user?.role === 'student' ? (
                  <>
                    {showPlacementPrep && <Link to="/placement-prep" className="btn btn-primary btn-lg"><Rocket size={17} aria-hidden="true" /> Placement Prep</Link>}
                    <Link to="/od" className="btn btn-primary btn-lg"><ClipboardCheck size={17} aria-hidden="true" /> OD Section</Link>
                    <Link to="/updates?tab=internships" className="btn btn-primary btn-lg"><Briefcase size={17} aria-hidden="true" /> Internships</Link>
                    <Link to="/timeline" className="btn btn-primary btn-lg"><CalendarDays size={17} aria-hidden="true" /> Timeline</Link>
                  </>
                ) : (
                  <>
                    <Link to="/od" className="btn btn-primary btn-lg">
                      <ClipboardCheck size={17} aria-hidden="true" /> {hod ? 'OD decisions' : 'Review OD requests'}
                    </Link>
                    <Link to="/timeline" className="btn btn-primary btn-lg">
                      <CalendarDays size={17} aria-hidden="true" /> Publish semester plan
                    </Link>
                    <Link to={hod ? '/admin?tab=faculty' : '/admin?tab=approvals'} className="btn btn-primary btn-lg">
                      {hod ? <Users size={17} aria-hidden="true" /> : <Award size={17} aria-hidden="true" />}
                      {hod ? 'Manage teachers' : 'Verify achievements'}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {student && <CampusPosts />}
      {!student && <section className="master-action-section" aria-label="Quick access">
        <div className="container">
          <div className="master-section-heading"><h2>Quick access</h2></div>
          <div className="master-action-grid">
            {[
              { to: '/timeline', icon: CalendarCheck, number: 'timeline', title: 'Semester plan', detail: hod ? 'Upload and publish the department schedule.' : 'Upload and publish your class schedule.', className: 'master-action-prep' },
              ...(hod ? [] : [{ to: '/admin?tab=marksheets', icon: FileSpreadsheet, number: 'marks', title: 'Marksheets', detail: 'Upload results and check student grades.', className: 'master-action-od' }]),
              { to: '/students', icon: Users, number: 'students', title: hod ? 'Department students' : 'Class students', detail: 'Find student profiles and academic records.', className: 'master-action-code' },
              { to: '/leaderboard?tab=cgpa', icon: GraduationCap, number: 'grades', title: 'Academic rankings', detail: 'Compare semester results and cumulative grades.', className: 'master-action-rank' },
            ].map(({ to, icon: Icon, number, title, detail, className }) => (
              <Link to={to} className={`master-action-card ${className}`} key={number}>
                <div className="master-action-top"><span aria-hidden="true" /><ArrowUpRight size={21} /></div>
                <div><Icon size={30} strokeWidth={1.8} /><h3>{title}</h3><p>{detail}</p></div>
              </Link>
            ))}
          </div>
        </div>
      </section>}

      {/* ── Stats Bar ─────────────────────────── */}
      <section className="lp-stats">
        <div className="container lp-stats-grid" style={student ? undefined : {gridTemplateColumns:"repeat(3, 1fr)"}}>
          {[
            { v: stats.totalStudents,      l: 'Students',       i: <Users size={28} /> },
            { v: stats.totalAchievements,  l: 'Achievements',   i: <Award size={28} /> },
            { v: stats.totalHackathonWins, l: 'Hackathon Wins', i: <Trophy size={28} /> },
            ...(student ? [{ v: stats.totalInternships, l: 'Internships', i: <Briefcase size={28} /> }] : []),
          ].map((s, i) => (
            <div key={i} className="stat-card card animate-fadeInUp" style={{ animationDelay: `${i * 0.06}s` }}>
              <div className="stat-icon">{s.i}</div>
              <div className="stat-number"><AnimatedNumber target={s.v} /></div>
              <div className="stat-label">{s.l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Top Achievers ─────────────────────── */}
      <section className="lp-section lp-achievers-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Star size={24} className="text-gradient" /> Top Achievers</h2>
              <p className="section-subtitle">Ranked by total achievement score</p>
            </div>
            <Link to="/leaderboard" className="btn btn-secondary btn-sm">View All →</Link>
          </div>
          <div className="lp-achievers-layout">
            <div className="lp-carousel">
              <AchieversCarousel achievers={topStudents} />
            </div>
            <div className="lp-podium-list">
              {topStudents.map((s, i) => (
                <Link key={s.id} to={`/profile/${s.id}`} className="lp-podium-row card card-hover animate-fadeInUp" style={{ animationDelay: `${i * 0.06}s` }}>
                  <span className="lp-pm-rank">{RANK_ICONS[i]}</span>
                  <div className="lp-pm-ava">{s.name[0]}</div>
                  <div className="lp-pm-info">
                    <div className="lp-pm-name">{s.name}</div>
                    <div className="lp-pm-meta">{s.class} · {s.achievement_count} achievements</div>
                  </div>
                  <div className="lp-pm-score">{s.score}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Scoring ───────────────────────────── */}
      {student && <section className="lp-section lp-scoring-section lp-section-alt">
        <div className="container">
          <div className="section-header" style={{ justifyContent: 'center', textAlign: 'center', flexDirection: 'column', gap: 0 }}>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Award size={24} className="text-gradient" /> How Scoring Works</h2>
            <p className="section-subtitle" style={{ marginTop: 6 }}>Every achievement contributes to your department rank</p>
          </div>
          <div className="lp-score-grid">
            {[
              { icon: <Zap size={28} />, title: 'Hackathon 1st Place',   pts: '+100', color: 'var(--gold-600)' },
              { icon: <Medal size={28} />, title: 'Hackathon 2nd Place',   pts: '+60',  color: '#6B7280' },
              { icon: <Medal size={28} />, title: 'Hackathon 3rd Place',   pts: '+40',  color: '#92400E' },
              { icon: <Award size={28} />, title: 'Participation',         pts: '+10',  color: 'var(--color-green)' },
              { icon: <Briefcase size={28} />, title: 'Internship 3+ months',  pts: '+70',  color: 'var(--color-green)' },
              { icon: <Briefcase size={28} />, title: 'Internship 1–3 months', pts: '+40',  color: 'var(--color-green)' },
              { icon: <BookOpen size={28} />, title: 'Online Course',         pts: '+15',  color: '#1D4ED8' },
              { icon: <Rocket size={28} />, title: 'Project',               pts: '+25',  color: '#C2410C' },
              { icon: <Award size={28} />, title: 'Certification',         pts: '+10',  color: 'var(--gold-600)' },
            ].map((item, i) => (
              <div key={i} className="lp-score-card card animate-fadeInUp" style={{ animationDelay: `${i * 0.04}s` }}>
                <span className="lp-score-icon">{item.icon}</span>
                <div className="lp-score-title">{item.title}</div>
                <div className="lp-score-pts" style={{ color: item.color }}>{item.pts}</div>
              </div>
            ))}
          </div>
        </div>
      </section>}

      {/* ── 300+ CSE Learners Running Photo Strip & OD Quick Links ── */}
      <LearnersPhotoMarquee totalStudents={stats.totalStudents} />

      {/* ── Live From Inceptron Marquee Highlights ── */}
      {student && <MarqueeSection />}

      <style>{`
        .lp { overflow-x: hidden; }

        /* ── Hero ── */
        .lp-hero {
          background: var(--hero-bg);
          border-bottom: 2px solid var(--border);
          padding: calc(var(--navbar-height) + 56px) 0 64px;
        }
        .lp-hero-inner {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
          align-items: center;
          gap: 32px;
          max-width: 1280px;
          margin: 0 auto;
        }
        .lp-hero-logo-col {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          position: relative;
          margin-left: -50px;
        }
        @media (max-width: 1199px) {
          .lp-hero-logo-col {
            margin-left: -25px;
          }
        }
        .hero-video-wrapper {
          position: relative;
          width: 100%;
          max-width: clamp(440px, 46vw, 700px);
          aspect-ratio: 1000 / 562;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: grab;
          user-select: none;
          -webkit-user-drag: none;
        }
        .hero-logo-video,
        .hero-frame-canvas {
          width: 100%;
          height: 100%;
          display: block;
          object-fit: contain;
          object-position: center;
          filter: drop-shadow(0 20px 40px rgba(0,0,0,0.15));
          background: transparent;
          mask-image: radial-gradient(ellipse 88% 88% at 50% 50%, black 50%, transparent 95%);
          -webkit-mask-image: radial-gradient(ellipse 88% 88% at 50% 50%, black 50%, transparent 95%);
          user-select: none;
          -webkit-user-drag: none;
          transition: opacity 0.15s ease;
        }
        .hero-frame-canvas {
          position: absolute;
          top: 0; left: 0;
          pointer-events: none;
          opacity: 0;
        }
        .hero-logo-video.hidden-layer {
          opacity: 0;
        }
        .hero-frame-canvas.visible-layer {
          opacity: 1;
        }
        .lp-hero-logo-img {
          width: 100%;
          max-width: clamp(440px, 46vw, 700px);
          height: auto;
          display: block;
          object-fit: contain;
          object-position: center;
          filter: drop-shadow(0 20px 40px rgba(0,0,0,0.15));
          background: transparent;
          mask-image: radial-gradient(ellipse 88% 88% at 50% 50%, black 50%, transparent 95%);
          -webkit-mask-image: radial-gradient(ellipse 88% 88% at 50% 50%, black 50%, transparent 95%);
          user-select: none;
          -webkit-user-drag: none;
        }
        [data-theme="dark"] .hero-logo-video,
        [data-theme="dark"] .hero-frame-canvas,
        [data-theme="dark"] .lp-hero-logo-img {
          mix-blend-mode: screen;
        }
        [data-theme="light"] .hero-logo-video,
        [data-theme="light"] .hero-frame-canvas,
        [data-theme="light"] .lp-hero-logo-img {
          mix-blend-mode: normal;
        }
        .lp-hero-text {
          flex: 1;
        }
        @media (max-width: 768px) {
          .lp-hero-inner { display: flex; flex-direction: column; text-align: center; gap: 32px; }
          .lp-hero-logo-col { flex: 0 0 180px; margin-left: 0; justify-content: center; }
        }


        .lp-pill {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 6px 14px;
          background: var(--green-50);
          border: 1.5px solid var(--border);
          border-radius: var(--radius-full);
          font-size: 13px; font-weight: 600;
          color: var(--color-green);
          margin-bottom: 22px;
        }
        .lp-pill-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: var(--color-green);
          animation: pulse 2s infinite;
          flex-shrink: 0;
        }
        .lp-h1 {
          font-size: clamp(32px, 5.5vw, 62px);
          font-weight: 900;
          font-family: 'Space Grotesk', sans-serif;
          line-height: 1.1;
          margin-bottom: 18px;
          color: var(--color-text);
        }
        .lp-h1-accent { color: var(--color-green); display: block; }
        .lp-sub {
          font-size: 17px; color: var(--color-text-muted);
          max-width: 520px; line-height: 1.7; margin-bottom: 36px;
        }
        .lp-sub strong { color: var(--color-text); }

        /* Hero ranking card */
        .lp-hero-card {
          background: var(--bg-primary);
          border: 2px solid var(--border);
          border-radius: var(--radius-lg);
          padding: 20px;
          border-top: 4px solid var(--color-green);
        }
        .lp-hero-card-label {
          font-size: 13px; font-weight: 700;
          color: var(--color-green);
          text-transform: uppercase; letter-spacing: 0.08em;
          margin-bottom: 14px;
        }
        .lp-rank-row {
          display: flex; align-items: center; gap: 10px;
          padding: 9px 10px; border-radius: var(--radius-sm);
          transition: background var(--transition);
          text-decoration: none; color: inherit;
          margin-bottom: 4px;
        }
        .lp-rank-row:hover { background: var(--bg-secondary); }
        .lp-rank-num { font-size: 16px; min-width: 26px; text-align: center; }
        .lp-rank-ava {
          width: 34px; height: 34px; background: var(--btn-primary-bg);
          border-radius: 50%; display: flex; align-items: center; justify-content: center;
          font-weight: 700; color: var(--btn-primary-color); font-size: 14px; flex-shrink: 0;
        }
        .lp-rank-info { flex: 1; min-width: 0; }
        .lp-rank-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lp-rank-meta { font-size: 11px; color: var(--color-text-muted); }
        .lp-rank-score { font-size: 14px; font-weight: 800; color: var(--color-green); font-family: 'Space Grotesk', sans-serif; flex-shrink: 0; }
        .lp-rank-score span { font-size: 10px; font-weight: 500; color: var(--color-text-faint); }

        /* ── Stats ── */
        .lp-stats { padding: 40px 0; background: var(--bg-primary); border-bottom: 2px solid var(--border); }
        .lp-stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
        @media (max-width: 768px) { .lp-stats-grid { grid-template-columns: repeat(2, 1fr); } }

        /* ── Sections ── */
        .lp-section { padding: 72px 0; }
        .lp-section-alt { background: var(--bg-secondary); border-top: 2px solid var(--border); border-bottom: 2px solid var(--border); }

        /* ── Top Achievers ── */
        .lp-achievers-layout { display: grid; grid-template-columns: 280px 1fr; gap: 28px; align-items: start; }
        @media (max-width: 900px) { .lp-achievers-layout { grid-template-columns: 1fr; } }

        /* Carousel */
        .lp-carousel { position: sticky; top: 76px; }
        .lp-carousel-card {
          background: var(--bg-secondary);
          border: 2px solid var(--border);
          border-top: 4px solid var(--color-green);
          border-radius: var(--radius-lg);
          padding: 28px 20px;
          text-align: center;
        }
        .lp-carousel-rank { font-size: 42px; font-weight: 900; font-family: 'Space Grotesk', sans-serif; color: var(--color-green); line-height: 1; margin-bottom: 14px; }
        .lp-carousel-avatar {
          width: 72px; height: 72px; background: var(--btn-primary-bg);
          border-radius: 50%; display: flex; align-items: center; justify-content: center;
          font-size: 30px; font-weight: 800; color: var(--btn-primary-color); margin: 0 auto 12px;
        }
        .lp-carousel-name { font-size: 17px; font-weight: 700; margin-bottom: 3px; }
        .lp-carousel-meta { font-size: 13px; color: var(--color-text-muted); margin-bottom: 10px; }
        .lp-carousel-ach {
          font-size: 12px; color: var(--color-green); margin-bottom: 14px;
          padding: 7px 10px; background: var(--green-50);
          border: 1px solid var(--border); border-radius: var(--radius-sm);
        }
        .lp-dots { display: flex; justify-content: center; gap: 6px; margin-top: 14px; }
        .lp-dot { width: 8px; height: 8px; background: var(--border); border-radius: 50%; border: none; cursor: pointer; transition: all var(--transition); }
        .lp-dot.active { background: var(--color-green); width: 20px; border-radius: 4px; }

        /* Podium list */
        .lp-podium-list { display: flex; flex-direction: column; gap: 8px; }
        .lp-podium-row { padding: 14px 18px; display: flex; align-items: center; gap: 12px; text-decoration: none; color: inherit; }
        .lp-pm-rank { font-size: 20px; flex-shrink: 0; width: 30px; text-align: center; }
        .lp-pm-ava { width: 40px; height: 40px; background: var(--btn-primary-bg); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; color: var(--btn-primary-color); font-size: 16px; flex-shrink: 0; }
        .lp-pm-info { flex: 1; min-width: 0; }
        .lp-pm-name { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lp-pm-meta { font-size: 12px; color: var(--color-text-muted); margin-top: 1px; }
        .lp-pm-score { font-size: 18px; font-weight: 900; color: var(--color-green); font-family: 'Space Grotesk', sans-serif; flex-shrink: 0; }

        [data-theme="light"] .lp-carousel-card { background: var(--bg-card); border: 2px solid var(--border); border-top: 4px solid var(--color-green); }
        [data-theme="light"] .lp-carousel-name { color: var(--color-text); }
        [data-theme="light"] .lp-carousel-meta { color: var(--color-text-muted); }
        [data-theme="light"] .lp-carousel-rank { color: var(--color-green); }
        [data-theme="light"] .lp-podium-row { background: var(--bg-card); border: 1px solid var(--border); color: var(--color-text); }
        [data-theme="light"] .lp-podium-row:hover { background: var(--green-50) !important; border-color: var(--color-green); box-shadow: 0 4px 14px var(--green-100); }
        [data-theme="light"] .lp-podium-row.active, [data-theme="light"] .lp-podium-row.selected { background: var(--green-100) !important; border-color: var(--color-green); }
        [data-theme="light"] .lp-pm-name { color: var(--color-text) !important; }
        [data-theme="light"] .lp-pm-meta { color: var(--color-text-muted) !important; }
        [data-theme="light"] .lp-pm-score { color: var(--color-green) !important; }

        /* ── Scoring ── */
        .lp-score-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 28px; }
        @media (max-width: 768px) { .lp-score-grid { grid-template-columns: 1fr 1fr; } }
        .lp-score-card { padding: 20px 16px; text-align: center; border-left: 4px solid var(--border); }
        .lp-score-icon { font-size: 28px; display: block; margin-bottom: 8px; }
        .lp-score-title { font-size: 12px; color: var(--color-text-muted); margin-bottom: 8px; font-weight: 500; }
        .lp-score-pts { font-size: 24px; font-weight: 900; font-family: 'Space Grotesk', sans-serif; }

      `}</style>
    </div>
  );
}
