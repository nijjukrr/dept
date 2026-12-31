import {Identity} from '../ui/Identity';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';

export default function ChangePassword() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (newPassword.length < 12) return setError('Use at least 12 characters for your new password.');
    if (newPassword !== confirmPassword) return setError('New passwords do not match.');
    if (newPassword === currentPassword) return setError('Choose a different password.');

    setSaving(true);
    try {
      await client.post('/auth/change-password', { currentPassword, newPassword });
      updateUser({ must_change_password: false });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update your password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="password-setup">
      <form className="password-setup-card" onSubmit={submit}>
        <Identity/>
        <h1>Set your own password</h1>
        <p>Welcome, {user?.name || user?.email}. Your temporary password must be changed before you can use the portal.</p>
        <label htmlFor="current-password">Temporary password</label>
        <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
        <label htmlFor="new-password">New password</label>
        <input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={12} required />
        <label htmlFor="confirm-password">Confirm new password</label>
        <input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} minLength={12} required />
        <small>Use at least 12 characters. Do not reuse the temporary password.</small>
        {error && <div className="password-setup-error" role="alert">{error}</div>}
        <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Set password and continue'}</button>
        <button type="button" className="password-setup-signout" onClick={logout}>Sign out</button>
      </form>
      <style>{`
        .password-setup { min-height: 100vh; display: grid; place-items: center; padding: 24px; background: var(--bg-primary, #f7faf8); color: var(--color-text, #17231d); }
        .password-setup-card { width: min(100%, 440px); display: grid; gap: 12px; padding: 32px; border: 1px solid var(--border, #dbe7de); border-radius: 20px; background: var(--bg-card, #fff); box-shadow: 0 16px 42px #00000014; }
        .password-setup-eyebrow { color: var(--brand); font-size: 12px; font-weight: 800; letter-spacing: .12em; }
        .password-setup h1 { margin: 0; font-size: 28px; }
        .password-setup p { margin: 0 0 8px; line-height: 1.55; opacity: .75; }
        .password-setup label { font-size: 13px; font-weight: 700; }
        .password-setup input { width: 100%; padding: 12px 14px; border: 1px solid #b9cec0; border-radius: 10px; background: var(--bg-primary, #fff); color: inherit; font: inherit; }
        .password-setup input:focus { outline: 2px solid var(--brand); outline-offset: 1px; }
        .password-setup small { opacity: .68; line-height: 1.4; }
        .password-setup-error { padding: 10px; border-radius: 8px; background: #fee2e2; color: #991b1b; }
        .password-setup button[type=submit] { margin-top: 4px; padding: 13px; border: 0; border-radius: 10px; background: var(--brand); color: white; font: inherit; font-weight: 700; cursor: pointer; }
        .password-setup button:disabled { opacity: .6; cursor: wait; }
        .password-setup-signout { border: 0; background: none; color: inherit; opacity: .7; cursor: pointer; }
      `}</style>
    </main>
  );
}
