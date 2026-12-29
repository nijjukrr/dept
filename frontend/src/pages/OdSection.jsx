import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarCheck, Users, Plus, Trash2, CheckCircle, XCircle,
  Bell, CheckCheck, Send, Search, Building2, MapPin, Calendar,
  Shield, AlertCircle, UserCheck
} from 'lucide-react';
import OdReviews from './OdWorkflow';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';

const HOD_BADGE = {
  pending: { label: 'Pending HOD Review', cls: 'badge-gold' },
  meet: { label: 'Meet HOD Required', cls: 'badge-red' },
  no: { label: 'No (Cleared)', cls: 'badge-green' },
};

const STATUS_BADGE = {
  pending_advisor: { label: 'Pending Teacher Approval', cls: 'badge-gold' },
  approved_by_advisor: { label: 'Approved by Teacher -> Sent to Admin', cls: 'badge-blue' },
  rejected_by_advisor: { label: 'Rejected by Teacher', cls: 'badge-red' },
};

function offsetDate(day, offset) {
  return new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0, 10);
}

export default function OdSection() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isFullAdmin = Boolean(user && (user.role === 'admin' || user.is_hod || user.designation?.toUpperCase() === 'HOD'));
  const isAdvisor = Boolean(user && user.role === 'faculty' && !isFullAdmin);
  const isStudent = user?.role === 'student';

  const tabFromUrl = searchParams.get('tab');
  const defaultTab = tabFromUrl || (isFullAdmin ? 'hod_review' : isAdvisor ? 'requests' : 'request');
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    if (tabFromUrl) {
      setActiveTab(tabFromUrl);
    } else if (isFullAdmin) {
      setActiveTab('hod_review');
    } else if (isAdvisor) {
      setActiveTab('requests');
    } else if (isStudent) {
      setActiveTab('request');
    }
  }, [tabFromUrl, isFullAdmin, isAdvisor, isStudent]);

  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Student / Advisor Team Builder state
  const [studentQuery, setStudentQuery] = useState('');
  const [directory, setDirectory] = useState([]);
  const [teamName, setTeamName] = useState('');
  const [eventName, setEventName] = useState('');
  const [venue, setVenue] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [preparingProof,setPreparingProof] = useState(false);
  const fileInput = useRef(null);
  const [proof,setProof] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const demo = Boolean(sessionStorage.getItem('SIET_demo_role'));
  const individual = isStudent && selectedMembers.length === 1;
  const limitedDates = individual || demo;
  const today = new Date().toISOString().slice(0,10);
  const earliest = offsetDate(today, 2);
  const latest = offsetDate(today, 365);
  const lastDay = startDate ? offsetDate(startDate, 6) : undefined;
  const dateError = !limitedDates ? '' :
    startDate && (startDate < earliest || startDate > latest) ? 'Choose a start date between ' + earliest + ' and ' + latest + '.' :
    startDate && endDate && (endDate < startDate || endDate > lastDay) ? 'Choose an end date between ' + startDate + ' and ' + lastDay + ' (seven days maximum).' : '';


  // Admin / Advisor filters and remark state
  const [statusFilter, setStatusFilter] = useState(isFullAdmin ? 'hod_pending' : 'all');
  const hasPickedFilterRef = useRef(false);
  const [actionRemarks, setActionRemarks] = useState({});
  const [decisionLoadingId, setDecisionLoadingId] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    hasPickedFilterRef.current = false;
    if (isFullAdmin) setStatusFilter('hod_pending');
    else setStatusFilter('all');
  }, [isFullAdmin]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId }, { replace: true });
  };

  const loadOdData = useCallback(async () => {
    setLoading(true);
    try {
      const [odRes, notifRes] = await Promise.all([
        client.get('/od', isFullAdmin ? { params: { include_pending: 'true' } } : {}),
        client.get('/notifications'),
      ]);
      const list = odRes.data?.data || [];
      const nextStats = odRes.data?.stats || {};
      setRequests(list);
      setStats(nextStats);
      setNotifications(notifRes.data?.data || []);
      setUnreadCount(notifRes.data?.unread_count || 0);
      if (isFullAdmin && !hasPickedFilterRef.current && (nextStats.hod_pending || 0) === 0 && list.length > 0) {
        setStatusFilter('all');
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load OD records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isFullAdmin]);

  const loadDirectory = useCallback(async (q = '') => {
    if (!q.trim()) { setDirectory([]); return; }
    try {
      const res = await client.get('/od/students', { params: q ? { search: q } : {} });
      setDirectory(res.data?.students || []);
    } catch {
      setDirectory([]);
    }
  }, []);

  useEffect(() => {
    loadOdData();
    loadDirectory('');
  }, [loadOdData, loadDirectory]);

  useEffect(() => {
    if (isStudent && user && selectedMembers.length === 0) {
      setSelectedMembers([{
        user_id: user.id,
        name: user.name,
        roll_no: user.roll_no,
        class: user.class,
        batch: user.batch,
        role: 'Team Leader',
      }]);
    }
  }, [isStudent, user]);

  useEffect(() => {
    const t = setTimeout(() => loadDirectory(studentQuery), 250);
    return () => clearTimeout(t);
  }, [studentQuery, loadDirectory]);

  const addMember = (student) => {
    if (selectedMembers.some(m => m.user_id === student.user_id)) return;
    setSelectedMembers(prev => [
      ...prev,
      {
        user_id: student.user_id,
        name: student.name,
        roll_no: student.roll_no,
        reg_no: student.reg_no,
        class: student.class,
        batch: student.batch,
        role: prev.length === 0 ? 'Team Leader' : 'Member',
      },
    ]);
  };

  const removeMember = (userId) => {
    if (isStudent && userId === user?.id) return;
    setSelectedMembers(prev => prev.filter(m => m.user_id !== userId));
  };

  const updateMemberRole = (userId, role) => {
    setSelectedMembers(prev => prev.map(m => m.user_id === userId ? { ...m, role } : m));
  };

  const handleSubmitOd = async (e) => {
    e.preventDefault();
    if (!eventName.trim() || !startDate) {
      showToast('Please enter Event Name and Start Date.', 'error');
      return;
    }
    if (selectedMembers.length === 0) {
      showToast('Select at least one student for the OD request.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isStudent ? '/od/requests' : '/od/advisor-apply';
      if (individual || demo) {
        if (!proof || proof.size > 1048576 || await proof.slice(0,5).text() !== '%PDF-') throw Error('Attach a PDF invitation up to 1 MB.');
        const encoded = await new Promise((resolve,reject) => {
          const reader = new FileReader();
          reader.onload=()=>resolve(reader.result.split(',')[1]); reader.onerror=reject; reader.readAsDataURL(proof);
        });
        await client.post('/od-applications', {event:eventName.trim(),institution:collegeName.trim(),venue:venue.trim(),
          starts:startDate,ends:endDate || startDate,proof:encoded,
          ...(demo ? {members:selectedMembers,team_name:teamName.trim(),remarks:remarks.trim()} : {})});
        setProof(null); setEventName(''); setVenue(''); setCollegeName(''); setStartDate(''); setEndDate(''); setTeamName(''); setRemarks('');
        showToast(isStudent ? 'OD request sent to your class advisor.' : 'OD request sent to the HOD.'); switchTab(isStudent ? 'my_requests' : 'requests'); return;
      }
      const res = await client.post(endpoint, {
        team_name: teamName.trim() || `${eventName.trim()} Team`,
        event_name: eventName.trim(),
        venue: venue.trim(),
        college_name: collegeName.trim(),
        start_date: startDate,
        end_date: endDate || startDate,
        members: selectedMembers,
        remarks: remarks.trim(),
      });
      if (res.data?.success) {
        showToast(isStudent
          ? 'OD Request sent to your Class Advisor for approval.'
          : 'OD submitted and Admin/HOD has been notified.'
        );
        setTeamName('');
        setEventName('');
        setVenue('');
        setCollegeName('');
        setStartDate('');
        setEndDate('');
        setRemarks('');
        if (!isStudent) setSelectedMembers([]);
        await loadOdData();
        switchTab(isStudent ? 'my_requests' : 'requests');
      }
    } catch (err) {
      showToast(err.response?.data?.error || err.message || 'Failed to submit OD request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvisorDecision = async (reqItem, decision) => {
    if (decisionLoadingId === reqItem.id) return;
    setDecisionLoadingId(reqItem.id);
    try {
      const res = await client.patch(`/od/${reqItem.id}/advisor-decision`, {
        decision,
        start_date: reqItem.start_date,
        end_date: reqItem.end_date,
        remarks: actionRemarks[reqItem.id] || '',
      });
      if (res.data?.data) {
        setRequests(prev => prev.map(r => r.id === reqItem.id ? res.data.data : r));
      }
      showToast(decision === 'approve'
        ? 'OD approved and moved to Admin/HOD with notification.'
        : 'OD request rejected and student notified.'
      );
      await loadOdData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to process OD decision.', 'error');
    } finally {
      setDecisionLoadingId(null);
    }
  };

  const handleHodDecision = async (reqItem, decision) => {
    if (decisionLoadingId === reqItem.id) return;
    setDecisionLoadingId(reqItem.id);
    try {
      const res = await client.patch(`/od/${reqItem.id}/hod-decision`, {
        decision,
        remarks: actionRemarks[reqItem.id] || '',
      });
      if (res.data?.data) {
        setRequests(prev => prev.map(r => r.id === reqItem.id ? res.data.data : r));
      }
      showToast(decision === 'no'
        ? 'Marked as No — moved to "No (Cleared)" & notified Class Advisor.'
        : 'Marked as Meet — moved to "Meet HOD" & notified Class Advisor.'
      );
      await loadOdData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update HOD decision.', 'error');
    } finally {
      setDecisionLoadingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await client.patch('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to mark notifications read.', 'error');
    }
  };

  const handleClearSeen = async () => {
    try {
      await client.delete('/notifications/clear-seen');
      setNotifications(prev => prev.filter(n => !n.is_read));
      showToast('Cleared seen notifications.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to clear notifications.', 'error');
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await client.patch(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      // ignore
    }
  };

  const filteredRequests = requests.filter(r => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'hod_pending') return r.status === 'approved_by_advisor' && (!r.hod_status || r.hod_status === 'pending');
    if (statusFilter === 'meet') return r.hod_status === 'meet';
    if (statusFilter === 'no') return r.hod_status === 'no';
    return r.status === statusFilter;
  });

  const tabs = isStudent
    ? [
        { id: 'request', label: 'Form Team & Request OD', icon: <Plus size={15} /> },
        { id: 'my_requests', label: 'My OD Requests', icon: <CalendarCheck size={15} /> },
        { id: 'notifications', label: `Notifications (${unreadCount})`, icon: <Bell size={15} /> },
      ]
    : isAdvisor
      ? [
          { id: 'requests', label: 'Class ODs', icon: <CalendarCheck size={15} /> },
          { id: 'apply_od', label: 'Apply OD with Date', icon: <Plus size={15} /> },
          { id: 'notifications', label: `Notifications (${unreadCount})`, icon: <Bell size={15} /> },
        ]
      : [
          { id: 'hod_review', label: 'OD & HOD Reporting', icon: <Shield size={15} /> },
          { id: 'notifications', label: `Admin Notifications (${unreadCount})`, icon: <Bell size={15} /> },
        ];

  return (
    <div className="page-content od-master">
      <div className="container">
        {toast && (
          <div className="card animate-fadeInUp" style={{
            position: 'fixed', top: 82, right: 24, zIndex: 1200,
            padding: '12px 18px', background: 'var(--bg-card)', color: 'var(--color-text)',
            border: '1px solid var(--border)',
            borderLeft: `4px solid ${toast.type === 'error' ? '#ef4444' : 'var(--color-green)'}`,
            boxShadow: '0 10px 28px rgba(0,0,0,0.2)', fontWeight: 600, fontSize: 13
          }}>
            {toast.msg}
          </div>
        )}

        <div className="section-header animate-fadeInUp" style={{ marginBottom: 24 }}>
          <div>
            <h1 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CalendarCheck size={28} className="text-gradient" />
              <span className="text-gradient">
                {isFullAdmin ? 'OD Notifications & HOD Reporting' : isAdvisor ? 'Advisor OD Management' : 'Student OD & Team Portal'}
              </span>
            </h1>
            <p className="section-subtitle" style={{ marginTop: 6 }}>
              {isStudent && 'Form your student team and submit On-Duty requests to your class advisor.'}
              {isAdvisor && `Allotted Class: ${user?.advising_class || 'CSE'} (${user?.advising_batch || '2025-2029'}) — Approve student ODs or apply OD with dates for HOD review.`}
              {isFullAdmin && 'Review forwarded teacher ODs, read notifications, and mark post-event HOD status (Meet / No).'}
            </p>
          </div>
          {isAdvisor && user?.advising_class && (
            <span className="badge badge-green" style={{ padding: '8px 14px', fontSize: 13 }}>
              {user.advising_class} · {user.advising_batch || '2025-2029'}
            </span>
          )}
        </div>

        {user?.is_demo && (
          <div className="card animate-fadeInUp" style={{
            padding: '12px 16px',
            marginBottom: 18,
            borderLeft: '4px solid #f59e0b',
            background: 'rgba(245, 158, 11, 0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            color: 'var(--color-text)',
          }}>
            <AlertCircle size={17} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>
              <strong>Read-only Demo Session:</strong> Sign in with your real HOD, Advisor, or Student account to submit ODs, approve requests, or mark <strong>Meet / No</strong> decisions.
            </span>
          </div>
        )}

        {/* Summary Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 24 }}>
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)' }}>Total ODs</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>{stats.total || 0}</div>
          </div>
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)' }}>Pending Teacher</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>{stats.pending_advisor || 0}</div>
          </div>
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)' }}>Sent to Admin</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-green)', marginTop: 4 }}>{stats.approved_by_advisor || 0}</div>
          </div>
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)' }}>HOD: Meet / No</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
              {stats.hod_meet || 0} / {stats.hod_no || 0}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="tab-bar animate-fadeInUp" style={{ marginBottom: 24, flexWrap: 'wrap' }}>
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              className={`tab-item ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => switchTab(t.id)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* STUDENT FORM TEAM / ADVISOR APPLY OD FORM */}
        {(activeTab === 'request' || activeTab === 'apply_od') && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
            <form onSubmit={handleSubmitOd} className="card" style={{ padding: 24 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', marginBottom: 16 }}>
                {isStudent ? 'New OD Request' : `Apply OD with Date (${user?.advising_class || 'Class'})`}
              </h2>

              {!individual && <div className="form-group">
                <label className="form-label">Team Name</label>
                <input
                  className="form-input"
                  placeholder="e.g. ByteForge Squad"
                  value={teamName}
                  onChange={e => setTeamName(e.target.value)}
                />
              </div>}

              <div className="form-group">
                <label className="form-label">Event / Hackathon / Workshop Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g. Smart India Hackathon Finals"
                  value={eventName}
                  onChange={e => setEventName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Host College / Org</label>
                  <input
                    className="form-input"
                    placeholder="e.g. PSG Tech"
                    value={collegeName}
                    onChange={e => setCollegeName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Venue / City</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Coimbatore"
                    value={venue}
                    onChange={e => setVenue(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">OD Start Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    min={limitedDates ? earliest : undefined}
                    max={limitedDates ? latest : undefined}
                    aria-describedby="od-date-help"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">OD End Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={endDate}
                    min={startDate}
                    max={limitedDates ? lastDay : undefined}
                    aria-describedby="od-date-help"
                    onChange={e => setEndDate(e.target.value)}
                  />
                </div>
              </div>

              {limitedDates && <p id="od-date-help" role={dateError ? 'alert' : undefined}>
                {dateError || 'Apply 2–365 days in advance. Each OD can cover up to seven days.'}
              </p>}
              <div className="form-group">
                {(individual || demo) && <label className="form-label">Invitation or brochure (PDF, up to 1 MB)
                  <input className="form-input" type="file" ref={fileInput} disabled={preparingProof} accept="application/pdf" required={!proof} onChange={e=>setProof(e.target.files[0])} /></label>}
                {demo && <button type="button" className="btn btn-secondary btn-sm" disabled={preparingProof} onClick={async () => {
                  setPreparingProof(true);
                  try {
                  const {jsPDF} = await import('jspdf');
                  const pdf = new jsPDF();
                  pdf.text('Sample invitation for an on-duty application',20,25);
                  const sample = new File([pdf.output('arraybuffer')],'sample-invitation.pdf',{type:'application/pdf'});
                  const selection = new DataTransfer();
                  selection.items.add(sample);
                  if (!fileInput.current) return;
                  fileInput.current.files = selection.files;
                  setProof(sample);
                  } catch { showToast('Could not prepare the sample. Try again or attach a PDF.','error'); } finally { setPreparingProof(false); }
                }}>Use sample invitation</button>}
                {demo && proof && <p role="status">Attached: {proof.name}</p>}
                {!individual && <><label className="form-label">Purpose / Remarks</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  placeholder="Additional notes for advisor / HOD..."
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                /></>}
              </div>

              <div style={{ marginTop: 12, marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', marginBottom: 8 }}>
                  Selected Team Members ({selectedMembers.length})
                </div>
                {selectedMembers.length === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                    Pick students from the directory panel to add to this OD team.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {selectedMembers.map(m => (
                      <div key={m.user_id} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                        padding: '8px 10px', borderRadius: 8, background: 'var(--bg-hover)', border: '1px solid var(--border)'
                      }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>{m.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{m.roll_no}{m.reg_no && m.reg_no !== m.roll_no ? ` (${m.reg_no})` : ''} · {m.class}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input
                            className="form-input"
                            style={{ width: 110, padding: '4px 8px', fontSize: 12 }}
                            value={m.role || ''}
                            onChange={e => updateMemberRole(m.user_id, e.target.value)}
                            placeholder="Role"
                          />
                          {(!isStudent || m.user_id !== user?.id) && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => removeMember(m.user_id)}
                              style={{ color: '#ef4444', padding: 4 }}
                              aria-label={`Remove ${m.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" className="btn btn-primary" disabled={submitting || preparingProof} style={{ width: '100%', justifyContent: 'center', gap: 8 }}>
                <Send size={15} />
                {submitting ? 'Submitting…' : isStudent ? 'Send OD Request to Teacher' : 'Submit OD & Notify Admin'}
              </button>
            </form>

            {/* Student Directory Picker */}
            <div className="card" style={{ padding: 24 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', marginBottom: 6 }}>
                {isStudent ? 'Form Team Within Students' : `Select Students (${user?.advising_class || 'Class'})`}
              </h2>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 14 }}>
                Search by student name or roll number and add teammates.
              </p>
              <div style={{ position: 'relative', marginBottom: 14 }}>
                <Search size={15} color="var(--color-text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  className="form-input"
                  style={{ paddingLeft: 36, width: '100%' }}
                  placeholder="Search students by name or roll no..."
                  value={studentQuery}
                  onChange={e => setStudentQuery(e.target.value)}
                />
              </div>

              <div style={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {directory.map(s => {
                  const added = selectedMembers.some(m => m.user_id === s.user_id);
                  return (
                    <div key={s.user_id} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                      padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-input)'
                    }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>{s.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{s.roll_no}{s.reg_no && s.reg_no !== s.roll_no ? ` (${s.reg_no})` : ''} · {s.class} · {s.batch}</div>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${added ? 'btn-secondary' : 'btn-primary'}`}
                        disabled={added}
                        onClick={() => addMember(s)}
                      >
                        {added ? 'Added' : '+ Add'}
                      </button>
                    </div>
                  );
                })}
                {directory.length === 0 && (
                  <p style={{ fontSize: 13, color: 'var(--color-text-muted)', textAlign: 'center', padding: 20 }}>
                    No matching students found.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* OD REQUESTS / HOD REVIEW LIST */}
        {(activeTab === 'my_requests' || activeTab === 'requests' || activeTab === 'hod_review') && (
          <div>
            <OdReviews user={user} />
            {(isFullAdmin || isAdvisor) && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {(isFullAdmin
                  ? [
                      { id: 'hod_pending', label: `Pending HOD Review (${stats.hod_pending || 0})` },
                      { id: 'meet', label: `Meet HOD (${stats.hod_meet || 0})` },
                      { id: 'no', label: `No (Cleared) (${stats.hod_no || 0})` },
                      { id: 'pending_advisor', label: `Pending Teacher (${stats.pending_advisor || 0})` },
                      { id: 'all', label: `All (${requests.length})` },
                    ]
                  : [
                      { id: 'all', label: `All (${requests.length})` },
                      { id: 'pending_advisor', label: `Pending My Approval (${stats.pending_advisor || 0})` },
                      { id: 'hod_pending', label: `With HOD (${stats.hod_pending || 0})` },
                      { id: 'meet', label: `Meet HOD (${stats.hod_meet || 0})` },
                      { id: 'no', label: `No (Cleared) (${stats.hod_no || 0})` },
                    ]
                ).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    className={`btn btn-sm ${statusFilter === f.id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => {
                      hasPickedFilterRef.current = true;
                      setStatusFilter(f.id);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="loading-screen"><div className="spinner" /></div>
            ) : filteredRequests.length === 0 ? (
              <div className="empty-state card" style={{ padding: 40 }}>
                <CalendarCheck size={42} color="var(--color-green)" style={{ opacity: 0.6, marginBottom: 12 }} />
                <h3>No team OD requests found</h3>
                <p style={{ color: 'var(--color-text-muted)' }}>
                  {isStudent ? 'Create a team OD request to send to your class advisor.' : 'No OD records match this filter.'}
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {filteredRequests.map(reqItem => {
                  const sBadge = STATUS_BADGE[reqItem.status] || { label: reqItem.status, cls: 'badge-gold' };
                  const hBadge = HOD_BADGE[reqItem.hod_status] || HOD_BADGE.pending;
                  return (
                    <div key={reqItem.id} className="card" style={{ padding: 20, border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <h3 style={{ fontSize: 17, fontWeight: 800, margin: 0, color: 'var(--color-text)' }}>
                              {reqItem.event_name}
                            </h3>
                            <span className="badge badge-blue">{reqItem.team_name}</span>
                            <span className="badge badge-violet">{reqItem.student_class} · {reqItem.student_batch}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 6 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Calendar size={13} /> {reqItem.start_date} to {reqItem.end_date || reqItem.start_date}
                            </span>
                            {reqItem.college_name && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Building2 size={13} /> {reqItem.college_name}
                              </span>
                            )}
                            {reqItem.venue && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <MapPin size={13} /> {reqItem.venue}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <span className={`badge ${sBadge.cls}`}>{sBadge.label}</span>
                          {reqItem.status === 'approved_by_advisor' && (
                            <span className={`badge ${hBadge.cls}`}>HOD: {hBadge.label}</span>
                          )}
                        </div>
                      </div>

                      {/* Team Members */}
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: 6 }}>
                          Team Members ({(reqItem.members || []).length})
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {(reqItem.members || []).map((m, idx) => (
                            <span key={`${m.user_id || m.roll_no}-${idx}`} className="tag" style={{ fontSize: 12 }}>
                              {m.name} ({m.roll_no}) {m.role ? `· ${m.role}` : ''}
                            </span>
                          ))}
                        </div>
                      </div>

                      {(reqItem.remarks || reqItem.advisor_remarks || reqItem.hod_remarks) && (
                        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {reqItem.remarks && <div><b>Note:</b> {reqItem.remarks}</div>}
                          {reqItem.advisor_remarks && <div><b>Advisor Remark ({reqItem.advisor_name || 'Advisor'}):</b> {reqItem.advisor_remarks}</div>}
                          {reqItem.hod_remarks && <div><b>HOD Remark:</b> {reqItem.hod_remarks}</div>}
                        </div>
                      )}

                      {/* Advisor / HOD Approval Controls for Pending Teacher ODs */}
                      {(isAdvisor || isFullAdmin) && reqItem.status === 'pending_advisor' && (
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                          <input
                            className="form-input"
                            style={{ flex: 1, minWidth: 200, padding: '8px 12px', fontSize: 13 }}
                            placeholder={isFullAdmin ? 'HOD / Advisor remarks (optional)...' : 'Advisor remarks (optional)...'}
                            value={actionRemarks[reqItem.id] || ''}
                            onChange={e => setActionRemarks(prev => ({ ...prev, [reqItem.id]: e.target.value }))}
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={decisionLoadingId === reqItem.id}
                            onClick={() => handleAdvisorDecision(reqItem, 'approve')}
                            style={{ gap: 6 }}
                          >
                            <CheckCircle size={14} /> {decisionLoadingId === reqItem.id ? 'Saving…' : isFullAdmin ? 'Approve OD' : 'Approve & Send to Admin'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={decisionLoadingId === reqItem.id}
                            onClick={() => handleAdvisorDecision(reqItem, 'reject')}
                            style={{ gap: 6 }}
                          >
                            <XCircle size={14} /> Reject
                          </button>
                        </div>
                      )}

                      {/* HOD Post-Event Reporting Options: Meet / No */}
                      {isFullAdmin && reqItem.status === 'approved_by_advisor' && (
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                          <input
                            className="form-input"
                            style={{ flex: 1, minWidth: 200, padding: '8px 12px', fontSize: 13 }}
                            placeholder="HOD post-event note (optional)..."
                            value={actionRemarks[reqItem.id] || ''}
                            onChange={e => setActionRemarks(prev => ({ ...prev, [reqItem.id]: e.target.value }))}
                          />
                          {reqItem.hod_status !== 'no' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={decisionLoadingId === reqItem.id}
                              onClick={() => handleHodDecision(reqItem, 'no')}
                              title="Already met HOD after event — mark as No & notify teacher"
                              style={{ gap: 6 }}
                            >
                              <UserCheck size={14} /> {decisionLoadingId === reqItem.id ? 'Updating…' : 'No'}
                            </button>
                          )}
                          {reqItem.hod_status !== 'meet' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              disabled={decisionLoadingId === reqItem.id}
                              onClick={() => handleHodDecision(reqItem, 'meet')}
                              title="Did not meet HOD — mark as Meet & notify teacher"
                              style={{ gap: 6 }}
                            >
                              <AlertCircle size={14} /> {decisionLoadingId === reqItem.id ? 'Updating…' : 'Meet'}
                            </button>
                          )}
                          {(reqItem.hod_status === 'meet' || reqItem.hod_status === 'no') && (
                            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)' }}>
                              Teacher Notified ✓
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={18} /> Notifications ({unreadCount} unread)
              </h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {unreadCount > 0 && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleMarkAllRead} style={{ gap: 6 }}>
                    <CheckCheck size={14} /> Mark All Read
                  </button>
                )}
                {notifications.some(n => n.is_read) && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearSeen} style={{ gap: 6, color: '#ef4444' }}>
                    <Trash2 size={14} /> Clear Seen
                  </button>
                )}
              </div>
            </div>

            {notifications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-muted)' }}>
                No notifications yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {notifications.map(n => (
                  <div
                    key={n.id}
                    onClick={() => { if (!n.is_read) handleMarkRead(n.id); }}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: n.is_read ? 'var(--bg-input)' : 'var(--accent-soft, rgba(16,185,129,0.08))',
                      cursor: n.is_read ? 'default' : 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
                        {!n.is_read && <span style={{ color: 'var(--color-green)', marginRight: 6 }}>●</span>}
                        {n.title}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 4 }}>{n.message}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                        {new Date(n.created_at).toLocaleString()}
                      </div>
                    </div>
                    {isFullAdmin && (n.related_id || n.od_request_id) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!n.is_read) handleMarkRead(n.id);
                          switchTab('hod_review');
                        }}
                      >
                        Review OD
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
