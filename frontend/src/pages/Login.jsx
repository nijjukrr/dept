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
  const { login, loginDemo } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedAdvisor, setSelectedAdvisor] = useState('advisor-a@cse.portal');

  const performLogin = async (idVal, pwVal) => {
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const signedInUser = await login(idVal, pwVal);
      navigate(signedInUser.must_change_password ? '/change-password' : '/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    performLogin(identifier.trim(), password);
  };

  const openDemo = async (role) => {
    setError('');
    setLoading(true);
    try {
      await loginDemo(role);
      navigate(role === 'student' ? '/' : '/admin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Demo sign-in is unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-experience">
      {/* Top Right Theme Switch */}
      <div className="login-top-controls" style={{ justifyContent: 'flex-end' }}>
        <SwitchMode width={72} height={36} />
      </div>

      {/* DUAL PANEL LAYOUT */}
      <div className="login-stage">
        <div className="auth-07-container">
          {/* LEFT PANEL: Full Screen Cover Artwork Panel */}
          <div className="auth-07-left-panel">
            <div className="auth-07-panel-artwork-bg">
              <img
                src="/main.png"
                alt="SIET Inceptron Dark Artwork"
                className={`login-hero-image login-hero-image-dark ${theme === 'dark' ? 'active' : ''}`}
              />
              <img
                src="/module.png"
                alt="SIET Inceptron Light Artwork"
                className={`login-hero-image login-hero-image-light ${theme === 'light' ? 'active' : ''}`}
              />
              <div className="login-left-overlay" />
            </div>

            <div className="auth-07-logo-wrapper">
              <span className="master-login-kicker">SRI SHAKTHI INSTITUTE · CSE</span>
              <h2 className="auth-07-left-heading">Make your next<br /><em>move count.</em></h2>
              <p className="auth-07-left-subheading">One place for your achievements, OD requests, coding progress, and placement journey.</p>
              <div className="master-login-points"><span>01 &nbsp; Build your profile</span><span>02 &nbsp; Track your progress</span><span>03 &nbsp; Move forward</span></div>
            </div>
          </div>

          {/* RIGHT PANEL: Authentication Form */}
          <div className="auth-07-form-wrapper">
            <div className="auth-07-card">
              {/* Mobile Header */}
              <div className="auth-07-mobile-header">
                <img
                  src={theme === 'dark' ? '/dark.png?v=2' : '/inceptron-logo.png?v=2'}
                  alt="SIET Inceptron Logo"
                  className="auth-07-mobile-logo"
                />
                <span className="auth-07-mobile-brand">SIET INCEPTRON</span>
              </div>

              <div className="auth-07-card-header">
                <span className="master-login-form-kicker">YOUR CAMPUS WORKSPACE</span>
                <h2 className="auth-07-card-title">Welcome back<span className="master-login-period">.</span></h2>
                <p className="auth-07-card-subtitle">
                  Sign in to pick up right where you left off.
                </p>
              </div>

              {error && (
                <div className="auth-07-error-alert" role="alert">
                  <AlertCircle size={18} className="auth-07-error-icon" />
                  <span>{error}</span>
                </div>
              )}

              {infoMsg && (
                <div className="auth-07-info-alert" role="status">
                  <span>{infoMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="auth-07-form">
                <div className="auth-07-field">
                  <label htmlFor="login-email" className="auth-07-label">
                    Email / Register No
                  </label>
                  <div className="auth-07-input-wrapper">
                    <User size={18} className="auth-07-input-icon" />
                    <input
                      id="login-email"
                      type="text"
                      className="auth-07-input"
                      placeholder="you@siet.ac.in or register number"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                      autoComplete="username"
                    />
                  </div>
                </div>

                <div className="auth-07-field">
                  <div className="auth-07-label-row">
                    <label htmlFor="login-password" className="auth-07-label">
                      Password
                    </label>
                    <button
                      type="button"
                      className="auth-07-forgot-pass"
                      onClick={() => setInfoMsg(import.meta.env.DEV ? 'Contact CSE Admin or use the Test Credentials below to sign in.' : 'Contact CSE Admin to reset your password.')}
                      style={{ background: 'none', border: 'none', padding: 0 }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="auth-07-input-wrapper">
                    <Lock size={18} className="auth-07-input-icon" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      className="auth-07-input auth-07-input-password"
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="auth-07-password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="auth-07-remember-row">
                  <label className="auth-07-toggle-switch">
                    <input
                      type="checkbox"
                      checked={keepSignedIn}
                      onChange={(e) => setKeepSignedIn(e.target.checked)}
                    />
                    <span className="auth-07-toggle-slider" />
                  </label>
                  <span
                    className="auth-07-remember-label"
                    onClick={() => setKeepSignedIn((v) => !v)}
                    style={{ cursor: 'pointer' }}
                  >
                    Keep me signed in for 30 days
                  </span>
                </div>

                <button
                  id="login-submit"
                  type="submit"
                  className="auth-07-submit-btn"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="auth-07-spinner" />
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>

              <div className="auth-07-first-time" role="note">
                <strong>New to Inceptron?</strong>
                <span>Your HOD or class advisor creates your account. Sign in with the email, roll number, or register number they gave you. For a password reset, contact the CSE Admin.</span>
              </div>

              <div className="auth-07-demo-section">
                <div className="auth-07-divider"><span>Explore the real portal · read-only</span></div>
                <div className="auth-07-demo-list">
                  {[['hod', 'HOD', Shield], ['advisor', 'Advisor', GraduationCap], ['student', 'Student', Users]].map(([role, label, Icon]) => (
                    <button key={role} type="button" className="auth-07-demo-btn" disabled={loading} onClick={() => openDemo(role)}>
                      <span className="auth-07-demo-badge"><Icon size={14} /> {label}</span>
                      <span className="auth-07-demo-val">Open {label} demo</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* TEST CREDENTIALS: 3 ROLES */}
              {import.meta.env.DEV && <div className="auth-07-demo-section">
                <div className="auth-07-divider">
                  <span>Test Credentials</span>
                </div>

                <div className="auth-07-demo-list">
                  {/* 1. Master Admin */}
                  <button
                    id="autologin-admin-btn"
                    type="button"
                    className="auth-07-demo-btn"
                    disabled={loading}
                    onClick={() => performLogin('admin@cse.portal', 'admin123')}
                  >
                    <span className="auth-07-demo-badge">
                      <Shield size={14} /> Admin
                    </span>
                    <span className="auth-07-demo-val">admin@cse.portal</span>
                  </button>

                  {/* 2. Class Advisor (CSE-A to CSE-E) */}
                  <div className="auth-07-demo-advisor-box">
                    <div className="auth-07-demo-advisor-top">
                      <button
                        id="autologin-advisor-btn"
                        type="button"
                        className="auth-07-demo-btn auth-07-demo-btn-inline"
                        disabled={loading}
                        onClick={() => performLogin(selectedAdvisor, 'advisor123')}
                      >
                        <span className="auth-07-demo-badge">
                          <GraduationCap size={14} /> Advisor
                        </span>
                        <span className="auth-07-demo-val">{selectedAdvisor}</span>
                      </button>
                    </div>
                    <div className="auth-07-advisor-pills">
                      {ADVISOR_PRESETS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setSelectedAdvisor(a.id)}
                          className={`auth-07-advisor-pill ${selectedAdvisor === a.id ? 'active' : ''}`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Student */}
                  <button
                    id="autologin-student-btn"
                    type="button"
                    className="auth-07-demo-btn"
                    disabled={loading}
                    onClick={() => performLogin('25CSE173', 'student123')}
                  >
                    <span className="auth-07-demo-badge">
                      <Users size={14} /> Student
                    </span>
                    <span className="auth-07-demo-val">25CSE173 · 714025104173</span>
                  </button>
                </div>
              </div>}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .login-experience {
          position: relative;
          width: 100vw;
          min-height: 100vh;
          background: var(--bg-primary, #05070b);
          color: var(--color-text, #ffffff);
          overflow: hidden;
          transition: background-color 750ms cubic-bezier(0.22, 1, 0.36, 1), color 550ms ease;
        }

        .login-top-controls {
          position: fixed;
          top: 20px;
          right: 20px;
          z-index: 1000;
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .login-stage {
          position: relative;
          width: 100vw;
          height: 100vh;
        }

        .auth-07-first-time {
          display: grid;
          gap: 7px;
          margin-top: 18px;
          padding: 14px 16px;
          border: 1px solid rgba(34, 197, 94, 0.25);
          border-radius: 12px;
          background: rgba(34, 197, 94, 0.07);
          font-size: 13px;
          line-height: 1.5;
        }
        .auth-07-first-time span { opacity: 0.78; }
        .auth-07-demo-access .auth-07-submit-btn { margin-top: 6px; }

        /* Light Theme Overrides */
        [data-theme="light"] .login-experience {
          background: #ffffff !important;
          color: #0f172a !important;
        }

        [data-theme="light"] .auth-07-container {
          background-color: #f8fafc !important;
          color: #0f172a !important;
        }

        [data-theme="light"] .auth-07-left-panel {
          background-color: #f8fafc !important;
          border-right-color: #e2e8f0 !important;
        }

        [data-theme="light"] .auth-07-form-wrapper {
          background: #f8fafc !important;
        }

        [data-theme="light"] .auth-07-card {
          background: #ffffff !important;
          border: 1px solid #e2e8f0 !important;
          box-shadow: 0 20px 45px -10px rgba(0, 0, 0, 0.08), 0 4px 12px rgba(0, 0, 0, 0.03) !important;
        }

        [data-theme="light"] .auth-07-card-title { color: #0f172a !important; }
        [data-theme="light"] .auth-07-card-subtitle { color: #64748b !important; }
        [data-theme="light"] .auth-07-label { color: #1e293b !important; }
        [data-theme="light"] .auth-07-mobile-brand { color: #0f172a !important; }

        [data-theme="light"] .auth-07-input {
          background: #f8fafc !important;
          border: 1px solid #cbd5e1 !important;
          color: #0f172a !important;
        }

        [data-theme="light"] .auth-07-input:-webkit-autofill,
        [data-theme="light"] .auth-07-input:-webkit-autofill:hover,
        [data-theme="light"] .auth-07-input:-webkit-autofill:focus,
        [data-theme="light"] .auth-07-input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 30px #f8fafc inset !important;
          -webkit-text-fill-color: #0f172a !important;
        }

        [data-theme="light"] .auth-07-input::placeholder { color: #94a3b8 !important; }

        [data-theme="light"] .auth-07-input:focus {
          border-color: var(--theme-primary, #2A7D14) !important;
          background: #ffffff !important;
          box-shadow: 0 0 0 3px var(--theme-focus, rgba(42, 125, 20, 0.15)) !important;
        }

        [data-theme="light"] .auth-07-toggle-slider { background-color: #cbd5e1 !important; }
        [data-theme="light"] .auth-07-remember-label { color: #475569 !important; }
        [data-theme="light"] .auth-07-forgot-pass { color: var(--theme-primary, #2A7D14) !important; }

        [data-theme="light"] .auth-07-divider::before,
        [data-theme="light"] .auth-07-divider::after { border-bottom-color: #e2e8f0 !important; }
        [data-theme="light"] .auth-07-divider span { color: #64748b !important; }

        [data-theme="light"] .auth-07-demo-btn,
        [data-theme="light"] .auth-07-demo-advisor-box {
          background: #ffffff !important;
          border: 1px solid #e2e8f0 !important;
        }

        [data-theme="light"] .auth-07-demo-btn:hover:not(:disabled),
        [data-theme="light"] .auth-07-demo-advisor-box:hover {
          background: #f8fafc !important;
          border-color: var(--theme-primary, #2A7D14) !important;
        }

        [data-theme="light"] .auth-07-demo-btn-inline {
          background: transparent !important;
          border: none !important;
        }

        [data-theme="light"] .auth-07-demo-badge { color: #0f172a !important; }
        [data-theme="light"] .auth-07-demo-val {
          background: #f0fdf4 !important;
          color: #15803d !important;
          border: 1px solid #bbf7d0 !important;
        }

        [data-theme="light"] .auth-07-advisor-pill {
          background: #f1f5f9 !important;
          border-color: #cbd5e1 !important;
          color: #334155 !important;
        }

        [data-theme="light"] .auth-07-advisor-pill.active {
          background: #84cc16 !important;
          border-color: #65a30d !important;
          color: #0a0a0a !important;
        }

        [data-theme="light"] .auth-07-input-icon,
        [data-theme="light"] .auth-07-password-toggle { color: #64748b !important; }
        [data-theme="light"] .auth-07-password-toggle:hover { color: #0f172a !important; }

        [data-theme="light"] .auth-07-submit-btn {
          background: #7cd600 !important;
          color: #ffffff !important;
          font-weight: 800 !important;
          box-shadow: 0 4px 18px rgba(124, 214, 0, 0.35) !important;
        }

        /* Auth-07 Dual-Panel Architecture */
        .auth-07-container {
          position: relative;
          display: flex;
          height: 100vh;
          width: 100vw;
          max-width: 100%;
          background-color: #05070b;
          font-family: 'Inter', system-ui, -apple-system, sans-serif;
          color: #ffffff;
          overflow: hidden;
          transition: background-color 750ms cubic-bezier(0.22, 1, 0.36, 1), color 550ms ease;
        }

        /* LEFT PANEL: Full Screen Cover Artwork Panel */
        .auth-07-left-panel {
          position: relative;
          flex: 1.15;
          height: 100%;
          background-color: #070a0f;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-end;
          padding: 56px 40px;
          border-right: 1px solid rgba(255, 255, 255, 0.08);
          overflow: hidden;
          transition: background-color 750ms cubic-bezier(0.22, 1, 0.36, 1), border-color 650ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .auth-07-panel-artwork-bg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 1;
        }

        .login-hero-image {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          opacity: 0;
          transition: opacity 700ms cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
        }

        .login-hero-image.active {
          opacity: 1;
        }

        .login-left-overlay {
          position: absolute;
          inset: 0;
          z-index: 2;
          background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 0.02),
            rgba(0, 0, 0, 0.22)
          );
          pointer-events: none;
        }

        .auth-07-logo-wrapper {
          position: relative;
          z-index: 5;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          max-width: 440px;
          width: 100%;
        }

        .auth-07-left-heading {
          font-family: 'Space Grotesk', -apple-system, sans-serif;
          font-size: 28px;
          font-weight: 800;
          color: #ffffff;
          letter-spacing: -0.02em;
          margin-bottom: 6px;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
        }

        .auth-07-left-subheading {
          font-size: 14.5px;
          color: rgba(255, 255, 255, 0.88);
          font-weight: 600;
          line-height: 1.5;
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.65);
        }

        /* RIGHT PANEL: Authentication Form Wrapper */
        .auth-07-form-wrapper {
          position: relative;
          z-index: 10;
          flex: 0.85;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding: 32px;
          height: 100%;
          background: #05070b;
          overflow-y: auto;
          transition: background-color 750ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .auth-07-card {
          width: 100%;
          max-width: 450px;
          margin: auto 0;
          background: #0b0f15;
          padding: 34px 30px;
          border-radius: 20px;
          border: 1px solid #1f2430;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6), 0 0 1px rgba(255, 255, 255, 0.08);
          transition: background-color 0.45s ease, border-color 0.45s ease, box-shadow 0.45s ease;
        }

        .auth-07-mobile-header {
          display: none;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-bottom: 24px;
        }

        .auth-07-mobile-logo {
          height: 38px;
          width: auto;
          object-fit: contain;
        }

        .auth-07-mobile-brand {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 800;
          font-size: 18px;
          color: #ffffff;
          letter-spacing: -0.01em;
        }

        .auth-07-card-header {
          margin-bottom: 24px;
          text-align: left;
        }

        .auth-07-card-title {
          font-family: 'Space Grotesk', -apple-system, sans-serif;
          font-size: 32px;
          font-weight: 800;
          color: #ffffff;
          letter-spacing: -0.03em;
          margin-bottom: 6px;
          line-height: 1.15;
        }

        .auth-07-card-subtitle {
          font-size: 14.5px;
          color: #9ca3af;
          font-weight: 400;
        }

        .auth-07-error-alert {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 16px;
          background: rgba(239, 68, 68, 0.12);
          border: 1px solid rgba(239, 68, 68, 0.3);
          border-radius: 12px;
          color: #fca5a5;
          font-size: 13.5px;
          font-weight: 500;
          margin-bottom: 18px;
        }

        .auth-07-info-alert {
          padding: 10px 14px;
          background: rgba(132, 204, 22, 0.12);
          border: 1px solid rgba(132, 204, 22, 0.3);
          border-radius: 12px;
          color: #bef264;
          font-size: 13px;
          font-weight: 500;
          margin-bottom: 18px;
        }

        [data-theme="light"] .auth-07-info-alert {
          background: #f0fdf4;
          border-color: #bbf7d0;
          color: #166534;
        }

        .auth-07-error-icon {
          flex-shrink: 0;
          color: #ef4444;
        }

        .auth-07-form {
          display: flex;
          flex-direction: column;
        }

        .auth-07-field {
          display: flex;
          flex-direction: column;
          margin-bottom: 18px;
        }

        .auth-07-label-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
        }

        .auth-07-label {
          font-size: 14px;
          font-weight: 600;
          color: #ffffff;
          margin-bottom: 8px;
        }

        .auth-07-label-row .auth-07-label {
          margin-bottom: 0;
        }

        .auth-07-forgot-pass {
          font-size: 13.5px;
          font-weight: 600;
          color: var(--color-green, #84cc16);
          cursor: pointer;
        }

        .auth-07-forgot-pass:hover {
          text-decoration: underline;
        }

        .auth-07-input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .auth-07-input-icon {
          position: absolute;
          left: 16px;
          color: #6b7280;
          pointer-events: none;
        }

        .auth-07-input {
          width: 100%;
          padding: 13px 18px 13px 46px;
          border: 1px solid #232833;
          border-radius: 12px;
          font-size: 15px;
          color: #ffffff;
          background: #11141c;
          transition: background-color 0.3s ease, border-color 0.3s ease;
        }

        .auth-07-input-password {
          padding-right: 46px;
        }

        .auth-07-input::placeholder {
          color: #6b7280;
        }

        .auth-07-input:focus {
          outline: none;
          border-color: var(--color-green, #84cc16);
          background: #151924;
          box-shadow: 0 0 0 3px rgba(132, 204, 22, 0.2);
        }

        .auth-07-password-toggle {
          position: absolute;
          right: 14px;
          background: transparent;
          border: none;
          color: #6b7280;
          padding: 4px;
          display: flex;
          cursor: pointer;
        }

        .auth-07-password-toggle:hover {
          color: #ffffff;
        }

        .auth-07-remember-row {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }

        .auth-07-toggle-switch {
          position: relative;
          display: inline-block;
          width: 44px;
          height: 24px;
          flex-shrink: 0;
        }

        .auth-07-toggle-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }

        .auth-07-toggle-slider {
          position: absolute;
          cursor: pointer;
          inset: 0;
          background-color: #232833;
          transition: 0.3s;
          border-radius: 24px;
        }

        .auth-07-toggle-slider:before {
          position: absolute;
          content: "";
          height: 18px;
          width: 18px;
          left: 3px;
          bottom: 3px;
          background-color: #ffffff;
          transition: 0.3s;
          border-radius: 50%;
        }

        .auth-07-toggle-switch input:checked + .auth-07-toggle-slider {
          background-color: var(--color-green, #84cc16);
        }

        .auth-07-toggle-switch input:checked + .auth-07-toggle-slider:before {
          transform: translateX(20px);
          background-color: #0a0a0a;
        }

        .auth-07-remember-label {
          font-size: 14px;
          color: #9ca3af;
          font-weight: 500;
        }

        .auth-07-submit-btn {
          width: 100%;
          padding: 14px;
          background: #84cc16;
          color: #0a0a0a;
          font-size: 16px;
          font-weight: 700;
          border: none;
          border-radius: 12px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          box-shadow: 0 4px 20px rgba(132, 204, 22, 0.35);
          transition: all 0.2s ease;
        }

        .auth-07-submit-btn:hover:not(:disabled) {
          background: #93d926;
          box-shadow: 0 6px 28px rgba(132, 204, 22, 0.5);
          transform: translateY(-1px);
        }

        .auth-07-submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .auth-07-spinner {
          width: 18px;
          height: 18px;
          border: 2px solid rgba(10, 10, 10, 0.3);
          border-top-color: #0a0a0a;
          border-radius: 50%;
          animation: auth07Spin 0.7s linear infinite;
        }

        @keyframes auth07Spin {
          to { transform: rotate(360deg); }
        }

        .auth-07-demo-section {
          margin-top: 24px;
        }

        .auth-07-divider {
          display: flex;
          align-items: center;
          text-align: center;
          margin-bottom: 14px;
        }

        .auth-07-divider::before,
        .auth-07-divider::after {
          content: '';
          flex: 1;
          border-bottom: 1px solid #232833;
        }

        .auth-07-divider span {
          padding: 0 12px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.1em;
          color: #94a3b8;
          text-transform: uppercase;
        }

        .auth-07-demo-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .auth-07-demo-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 11px 14px;
          border-radius: 12px;
          border: 1px solid #1f2430;
          background: #11141c;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .auth-07-demo-btn:hover:not(:disabled) {
          border-color: rgba(132, 204, 22, 0.55);
          background: #161b26;
        }

        .auth-07-demo-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .auth-07-demo-advisor-box {
          border-radius: 12px;
          border: 1px solid #1f2430;
          background: #11141c;
          padding: 10px 14px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          transition: border-color 0.2s ease;
        }

        .auth-07-demo-advisor-box:hover {
          border-color: rgba(132, 204, 22, 0.55);
        }

        .auth-07-demo-btn-inline {
          padding: 0;
          border: none;
          background: transparent;
        }

        .auth-07-demo-btn-inline:hover:not(:disabled) {
          background: transparent;
          border: none;
        }

        .auth-07-advisor-pills {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }

        .auth-07-advisor-pill {
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          border: 1px solid #2b3242;
          background: #0b0f15;
          color: #cbd5e1;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .auth-07-advisor-pill.active {
          background: #84cc16;
          border-color: #84cc16;
          color: #0a0a0a;
        }

        .auth-07-demo-badge {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-size: 13.5px;
          font-weight: 700;
          color: #ffffff;
        }

        .auth-07-demo-val {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
          font-weight: 600;
          padding: 4px 10px;
          border-radius: 8px;
          background: rgba(16, 185, 129, 0.12);
          color: #34d399;
          border: 1px solid rgba(16, 185, 129, 0.25);
        }

        @media (max-width: 868px) {
          .auth-07-container {
            height: auto;
            min-height: 100vh;
            overflow-y: auto;
          }

          .auth-07-left-panel {
            display: none;
          }

          .auth-07-mobile-header {
            display: flex;
          }

          .auth-07-form-wrapper {
            width: 100%;
            height: auto;
            min-height: 100vh;
            justify-content: center;
            padding: 80px 16px 24px;
          }

          .auth-07-card {
            padding: 28px 20px;
            border-radius: 16px;
          }
        }
      `}</style>
    </div>
  );
}
