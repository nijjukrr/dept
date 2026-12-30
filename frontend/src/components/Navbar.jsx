import { showPlacementPrep } from '../features';
import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import SwitchMode from './ui/switch-mode';
import NotificationBell from './NotificationBell';
import client from '../api/client';
import { Home, Zap, Trophy, GraduationCap, Code, Shield, Palette, CalendarCheck, LogOut, Target } from 'lucide-react';
import { subscribeAchievementEvents } from '../utils/achievementEvents';
import './Navbar.css';

const pages={
  '/admin':()=>import('../pages/Admin'),
  '/timeline':()=>import('../pages/Timeline'),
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 60);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  const isStudent = user?.role === 'student';
  const isStaff = Boolean(user && (user.is_admin || user.role === 'admin' || user.role === 'faculty'));

  const navLinks = [
    { to: '/', label: 'Home', shortLabel: 'Home', icon: <Home size={16} /> },
    ...(isStudent ? [{ to: '/updates', label: 'Updates', shortLabel: 'Updates', icon: <Zap size={16} /> }] : []),
    ...(user?.role==='admin' || user?.is_hod ? [{ to: '/publish', label: 'Publish', shortLabel: 'Publish', icon: <Zap size={16} /> }] : []),
    { to: '/timeline', label: 'Semester Timeline', shortLabel: 'Timeline', icon: <CalendarCheck size={16} /> },
    { to: '/od', label: isStaff ? 'OD & Reporting' : 'OD Section', shortLabel: 'OD', icon: <CalendarCheck size={16} /> },
    { to: '/leaderboard', label: 'Leaderboard', shortLabel: 'Leaderboard', icon: <Trophy size={16} /> },
    ...(isStudent ? [{ to: '/platforms', label: 'Platforms', shortLabel: 'Platforms', icon: <Code size={16} /> }] : []),
    ...(showPlacementPrep && isStudent ? [{ to: '/placement-prep', label: 'Placement Prep', shortLabel: 'Prep', icon: <Target size={16} /> }] : []),
    ...(showPlacementPrep && isStaff ? [{ to: '/placement-prep', label: 'Prep Tracker', shortLabel: 'Prep', icon: <Target size={16} /> }] : []),
    ...(isStaff ? [{ to: '/students', label: 'Students', shortLabel: 'Students', icon: <GraduationCap size={16} /> }] : []),
  ];

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/login');
  };

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="navbar-inner" onMouseOver={preparePage} onFocus={preparePage}>
        <Link to="/" className="navbar-brand">
          <div className="brand-logo">
            <img src={theme === 'dark' ? '/dark.png?v=2' : '/inceptron-logo.png?v=2'} alt="Inceptron Logo" className="brand-logo-img" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div className="brand-text">
            <span className="brand-name">SIET <span className="brand-highlight">Inceptron</span></span>
            <span className="brand-dept">CSE Portal</span>
          </div>
        </Link>

        <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
          {navLinks.map(link => (
            <Link
              key={link.to}
              to={link.to}
              className={`nav-link ${isActive(link.to) && link.to !== '/' ? 'active' : link.to === '/' && location.pathname === '/' ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <span className="nav-icon">{link.icon}</span>
              <span className="nav-label-full">{link.label}</span>
              <span className="nav-label-short">{link.shortLabel || link.label}</span>
            </Link>
          ))}

          {isStaff && (
            <Link to="/admin" className={`nav-link ${isActive('/admin') ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              <span className="nav-icon"><Shield size={16} /></span>
              <span className="nav-label-full">Dashboard</span>
              <span className="nav-label-short">Dashboard</span>
              {user.role === 'faculty' && pendingCount > 0 && <span className="nav-pending-badge">{pendingCount}</span>}
            </Link>
          )}
        </div>

        <div className="navbar-actions">
          <SwitchMode width={64} height={32} />
          <Link to="/theme" className="btn btn-ghost btn-sm nav-theme-btn" title="Theme & Color Settings" aria-label="Theme Settings" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}>
            <Palette size={18} />
          </Link>
          {user && <NotificationBell />}
          {user && (
            <div className="user-menu" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Link to={isStaff ? '/admin' : `/profile/${user.id}`} className="user-chip" title={user.advising_class ? `${user.name} (${user.advising_class})` : user.name}>
                <div className="user-avatar-sm">{user.name?.[0] || '?'}</div>
                <span className="user-name">{user.name?.split(' ')[0] || 'User'}</span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Logout"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '6px 10px' }}
              >
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>

        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          <span /><span /><span />
        </button>
      </div>
    </nav>
  );
}
