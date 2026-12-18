import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import SwitchMode from '../components/ui/switch-mode';
import { Eye, EyeOff, Lock, User, ArrowRight, AlertCircle, Shield, GraduationCap, Users } from 'lucide-react';

const ADVISOR_PRESETS = [
  { label: 'CSE-A', id: 'advisor-a@cse.portal' },
  { label: 'CSE-B', id: 'advisor-b@cse.portal' },
  { label: 'CSE-C', id: 'advisor-c@cse.portal' },
  { label: 'CSE-D', id: 'advisor-d@cse.portal' },
  { label: 'CSE-E', id: 'advisor-e@cse.portal' },
];

export default function Login() {
  const { login } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedAdvisorClass, setSelectedAdvisorClass] = useState('advisor-a@cse.portal');

  const performLogin = async (idVal, pwVal) => {
    setError('');
    setLoading(true);
    try {
      await login(idVal, pwVal);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid login credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    performLogin(identifier.trim(), password);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      color: 'var(--color-text)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 16px',
      position: 'relative',
    }}>
      <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 50 }}>
        <SwitchMode width={68} height={34} />
      </div>

      <div style={{
        width: '100%',
        maxWidth: 940,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: 24,
        alignItems: 'stretch',
      }}>
        {/* LEFT: SIGN-IN FORM */}
        <div className="card" style={{ padding: '32px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <img
              src={theme === 'dark' ? '/dark.png?v=2' : '/inceptron-logo.png?v=2'}
              alt="SIET Inceptron"
              style={{ width: 44, height: 44, objectFit: 'contain' }}
            />
            <div>
              <div style={{ fontSize: 18, fontWeight: 900, fontFamily: "'Space Grotesk', sans-serif", color: 'var(--color-text)' }}>
                SIET <span style={{ color: 'var(--accent-text)' }}>Inceptron</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', fontWeight: 600 }}>
                CSE Department Portal
              </div>
            </div>
          </div>

          <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 6px', color: 'var(--color-text)' }}>Sign in</h1>
          <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)', marginBottom: 22 }}>
            Log in as Master Admin, Class Advisor, or Student.
          </p>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label htmlFor="login-id" className="form-label">Email / Roll No / Username</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                <input
                  id="login-id"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="e.g. admin, advisor-a, or 714025104001"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-pass" className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                <input
                  id="login-pass"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingLeft: 38, paddingRight: 40 }}
                  placeholder="Enter password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    padding: 4,
                  }}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        </div>

        {/* RIGHT: 3 ROLE ACCOUNTS QUICK SIGN-IN */}
        <div className="card" style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 4px', color: 'var(--color-text)' }}>
              3 Role Accounts
            </h2>
            <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: 0 }}>
              Click any role below to sign in directly or prefill credentials.
            </p>
          </div>

          {/* 1. MASTER ADMIN */}
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-hover)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14, color: 'var(--color-text)' }}>
                <Shield size={16} style={{ color: 'var(--accent-text)' }} /> Master Admin (HOD)
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={loading}
                onClick={() => performLogin('admin@cse.portal', 'admin123')}
              >
                Login Admin
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              User: <code>admin@cse.portal</code> · Pass: <code>admin123</code>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
              Add/remove teachers, view all classes, OD notifications & Meet / No actions.
            </div>
          </div>

          {/* 2. CLASS ADVISOR (5 TEACHERS) */}
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-hover)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14, color: 'var(--color-text)' }}>
                <GraduationCap size={16} style={{ color: 'var(--accent-text)' }} /> Class Advisor (5 Teachers)
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={loading}
                onClick={() => performLogin(selectedAdvisorClass, 'advisor123')}
              >
                Login Advisor
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {ADVISOR_PRESETS.map(a => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedAdvisorClass(a.id)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: '1px solid var(--border-strong)',
                    background: selectedAdvisorClass === a.id ? 'var(--btn-primary-bg)' : 'var(--bg-input)',
                    color: selectedAdvisorClass === a.id ? 'var(--btn-primary-color)' : 'var(--color-text)',
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              User: <code>{selectedAdvisorClass}</code> · Pass: <code>advisor123</code>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
              Manage allotted class students, approve/reject student ODs, apply OD with date.
            </div>
          </div>

          {/* 3. STUDENT */}
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-hover)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14, color: 'var(--color-text)' }}>
                <Users size={16} style={{ color: 'var(--accent-text)' }} /> Student
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={loading}
                onClick={() => performLogin('714025104001', 'student123')}
              >
                Login Student
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
              Roll No: <code>714025104001</code> (or any MARKS roll no) · Pass: <code>student123</code>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
              View leaderboard, apply for internships in Updates, form OD team & send OD request.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
