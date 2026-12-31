import {Identity} from '../ui/Identity';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';

const activationToken = typeof window === 'undefined' ? '' : window.location.hash.slice(1);

export default function ActivateAccount() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (password.length < 12) return setError('Use at least 12 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setSaving(true);
    try {
      await client.post('/auth/activate', { token: activationToken, password });
      window.history.replaceState(null, '', '/activate');
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Activation failed. Ask CSE Admin for a new link.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="activate-page">
      <div className="activate-card">
        <Identity/>
        <h1>Activate your account</h1>
        {done ? <><p>Your account is ready. Sign in with the password you created.</p><Link to="/login">Go to sign in</Link></> : (
          <form onSubmit={submit}>
            <p>Create a private password for your account. This invitation works once and expires automatically.</p>
            {!activationToken && <div role="alert" className="activate-error">Activation link is missing. Ask CSE Admin for a new invitation.</div>}
            <label htmlFor="activation-password">New password</label>
            <input id="activation-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} minLength={12} required />
            <label htmlFor="activation-confirm">Confirm password</label>
            <input id="activation-confirm" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} minLength={12} required />
            {error && <div role="alert" className="activate-error">{error}</div>}
            <button type="submit" disabled={!activationToken || saving}>{saving ? 'Activating…' : 'Activate account'}</button>
          </form>
        )}
      </div>
      <style>{`
        .activate-page { min-height: 100vh; padding: 24px; display: grid; place-items: center; background: var(--bg-primary, #f7faf8); color: var(--color-text, #17231d); }
        .activate-card { width: min(100%, 440px); padding: 32px; border: 1px solid var(--border, #dbe7de); border-radius: 20px; background: var(--bg-card, #fff); box-shadow: 0 16px 42px #00000014; }
        .activate-card > span { color: var(--brand); font-size: 12px; font-weight: 800; letter-spacing: .12em; }
        .activate-card h1 { margin: 12px 0; font-size: 28px; }
        .activate-card p { line-height: 1.55; opacity: .75; }
        .activate-card form { display: grid; gap: 12px; }
        .activate-card label { font-size: 13px; font-weight: 700; }
        .activate-card input { width: 100%; padding: 12px 14px; border: 1px solid #b9cec0; border-radius: 10px; background: var(--bg-primary, #fff); color: inherit; font: inherit; }
        .activate-card input:focus { outline: 2px solid var(--brand); outline-offset: 1px; }
        .activate-card button, .activate-card a { display: block; width: 100%; padding: 13px; border: 0; border-radius: 10px; background: var(--brand); color: white; font: inherit; font-weight: 700; text-align: center; cursor: pointer; text-decoration: none; }
        .activate-card button:disabled { opacity: .6; cursor: not-allowed; }
        .activate-error { padding: 10px; border-radius: 8px; background: #fee2e2; color: #991b1b; }
      `}</style>
    </main>
  );
}
