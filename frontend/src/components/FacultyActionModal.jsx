import { useState } from 'react';
import client from '../api/client';

const CLASSES = ['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'];

export default function FacultyActionModal({ onClose, onSaved, showToast }) {
  const demo = sessionStorage.getItem('SIET_demo_role') === 'hod';
  const [form, setForm] = useState({
    name: '',
    email: '',
    designation: 'Class Advisor',
    department: 'CSE',
    advising_class: 'CSE-A',
    advising_batch: '2025-2029',
    password: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email) return showToast('Name and Email are required', 'error');

    setLoading(true);
    try {
      const res = await client.post('/admin/faculty', form);
      const pwd = res.data?.temporary_password || form.password;
      showToast(demo ? 'Demo teacher added.' : `Teacher added! Login: ${form.email} / ${pwd}`);
      onSaved();
      onClose();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to add teacher', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h2 className="modal-title">Add Class Advisor / Teacher</h2>
          <button className="modal-close btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input
              className="form-input"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. DR. ANITA K"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email Address *</label>
            <input
              className="form-input"
              type="email"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="advisor@cse.portal"
              required
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Allotted Class *</label>
              <select
                className="form-select"
                value={form.advising_class}
                onChange={e => setForm({ ...form, advising_class: e.target.value })}
              >
                {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Allotted Batch *</label>
              <input
                className="form-input"
                value={form.advising_batch}
                onChange={e => setForm({ ...form, advising_batch: e.target.value })}
                placeholder="2025-2029"
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Designation</label>
              <input
                className="form-input"
                value={form.designation}
                onChange={e => setForm({ ...form, designation: e.target.value })}
              />
            </div>
            {!demo && <div className="form-group">
              <label className="form-label">Login Password</label>
              <input
                className="form-input"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Leave blank to generate a password"
                type="password"
              />
            </div>}
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Adding...' : 'Add Teacher'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
