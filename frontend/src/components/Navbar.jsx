import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import SwitchMode from './ui/switch-mode';
import client from '../api/client';
import { Home, Zap, Trophy, GraduationCap, Code, Shield, Palette } from 'lucide-react';
import { subscribeAchievementEvents } from '../utils/achievementEvents';
import './Navbar.css';

export default function Navbar() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const location = useLocation();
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

    client.get('/achievements/pending/count')
      .then(res => setPendingCount(res.data?.count || 0))
      .catch(() => setPendingCount(0));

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
      unsubscribe();
    };
  }, [user]);

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  const navLinks = [
    { to: '/', label: 'Home', shortLabel: 'Home', icon: <Home size={16} /> },
    { to: '/updates', label: 'Updates', shortLabel: 'Updates', icon: <Zap size={16} />, studentOnly: true },
    { to: '/leaderboard', label: 'Leaderboard', shortLabel: 'Leaderboard', icon: <Trophy size={16} /> },
    { to: '/platforms', label: 'Platforms', shortLabel: 'Platforms', icon: <Code size={16} /> },
    { to: '/students', label: 'Students', shortLabel: 'Students', icon: <GraduationCap size={16} />, staffOnly: true },
  ];

  return (
    <nav className={`navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="navbar-inner">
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
          {navLinks.map(link => {
            return (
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
            );
          })}

          {user && (user.is_admin || user.role === 'admin' || user.role === 'faculty') && (
            <Link to="/admin" className={`nav-link ${isActive('/admin') ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>
              <span className="nav-icon"><Shield size={16} /></span>
              <span className="nav-label-full">{user.role === 'faculty' ? 'Management' : 'Admin'}</span>
              <span className="nav-label-short">{user.role === 'faculty' ? 'Manage' : 'Admin'}</span>
              {user.role === 'faculty' && pendingCount > 0 && <span className="nav-pending-badge">{pendingCount}</span>}
            </Link>
          )}
        </div>

        <div className="navbar-actions">
          <SwitchMode width={64} height={32} />
          <Link to="/theme" className="btn btn-ghost btn-sm nav-theme-btn" title="Theme & Color Settings" aria-label="Theme Settings" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '6px 10px' }}>
            <Palette size={18} />
          </Link>
          {user && (
            <div className="user-menu">
              <Link to={`/profile/${user.id}`} className="user-chip">
                <div className="user-avatar-sm">{user.name?.[0] || '?'}</div>
                <span className="user-name">{user.name?.split(' ')[0] || 'User'}</span>
              </Link>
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
