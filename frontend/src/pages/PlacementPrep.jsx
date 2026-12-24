import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, BookOpen, Star, CheckCircle2, Search,
  ChevronLeft, ChevronRight, ExternalLink, ArrowLeft, Flame,
  RefreshCw, Info, Check, Code2, Layers, Building2, Swords,
  Map as MapIcon, BarChart3, Trophy, UserCheck, Users, Shield, Download
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import {
  DIFF_STYLE, MONTH_NAMES, PLATFORM_META, CircularRing, PlatformLinksRow
} from '../components/placement/PrepCharts';
import StudentDeepAnalysisPanel from '../components/placement/StudentAnalysisPanel';
import './PlacementPrep.css';

const STUDENT_TABS = [
  { id: 'problems', label: 'Problems', icon: Code2 },
  { id: 'challenges', label: 'Challenges', icon: Swords },
  { id: 'dsa', label: 'Practice DSA', icon: Layers },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'roadmaps', label: 'Roadmaps', icon: MapIcon },
  { id: 'analysis', label: 'Analysis', icon: BarChart3 },
  { id: 'board', label: 'Board', icon: Trophy },
];

export default function PlacementPrep() {
  const { user } = useAuth();
  const isStaff = Boolean(user && (user.is_admin || user.role === 'admin' || user.role === 'faculty'));

  // ─── STUDENT STATE ──────────────────────────────────────────────────────────
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('problems');
  const [activeSheet, setActiveSheet] = useState(null);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState(null);

  const [companySearch, setCompanySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  const [boardSearch, setBoardSearch] = useState('');
  const [boardClass, setBoardClass] = useState('all');

  const [probSearch, setProbSearch] = useState('');
  const [probDiff, setProbDiff] = useState('all');
  const [probTopic, setProbTopic] = useState('all');

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const [togglingId, setTogglingId] = useState(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [toast, setToast] = useState(null);
  const [showGoalModal, setShowGoalModal] = useState(false);

  // ─── STAFF (ADVISOR / HOD) STATE ────────────────────────────────────────────
  const [staffOverview, setStaffOverview] = useState(null);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffClassFilter, setStaffClassFilter] = useState('all');
  const [staffReadiness, setStaffReadiness] = useState('all');
  const [staffVisibleCount, setStaffVisibleCount] = useState(50);
  const [loadError, setLoadError] = useState(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [loadingStudentDetail, setLoadingStudentDetail] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (isStaff) {
        const res = await client.get('/placement-prep/staff/overview');
        setStaffOverview(res.data);
      } else {
        const res = await client.get('/placement-prep');
        setData(res.data);
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Failed to load placement analytics.';
      setLoadError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const inspectStudent = async (userId) => {
    setLoadingStudentDetail(true);
    try {
      const res = await client.get(`/placement-prep/staff/student/${userId}`);
      setSelectedStudentDetail(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load student coding analysis.', 'error');
    } finally {
      setLoadingStudentDetail(false);
    }
  };

  const handleToggleProblem = async (problem) => {
    if (!problem || togglingId === problem.id) return;
    setTogglingId(problem.id);
    try {
      const res = await client.post('/placement-prep/toggle', {
        problem_id: problem.id,
        company_id: problem.company_id,
        solved: !problem.solved,
      });
      setData(res.data);
      showToast(
        !problem.solved
          ? `Marked "${problem.title}" solved (+${problem.xp} XP)`
          : `Unmarked "${problem.title}"`
      );
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update problem status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSyncAllPlatforms = async () => {
    setSyncingAll(true);
    try {
      const res = await client.post('/placement-prep/sync-all');
      setData(res.data);
      showToast(res.data.message || 'Synced all connected coding platforms.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Connect a platform handle on Platforms page first.', 'error');
    } finally {
      setSyncingAll(false);
    }
  };

  const openSheet = (sheetSpec) => {
    setActiveSheet(sheetSpec);
    setProbSearch('');
    setProbDiff('all');
    setProbTopic('all');
  };

  const resolvedSheet = useMemo(() => {
    if (!data || !activeSheet) return null;

    if (activeSheet.kind === 'company') {
      const c = data.companies?.find((item) => item.id === activeSheet.id);
      if (!c) return null;
      return {
        backLabel: 'Back to Companies',
        badgeText: c.short,
        badgeColor: c.color,
        badgeBg: c.bgTint,
        title: c.name,
        subtitle: `${c.track} · ${c.tier.toUpperCase()}`,
        problems: c.problems || [],
        solvedCount: c.solvedCount,
        totalProblems: c.totalProblems,
        progressPct: c.progressPct,
        earnedXp: c.earnedXp,
        totalXp: c.totalXp,
      };
    }

    if (activeSheet.kind === 'language') {
      const lang = data.languageTracks?.find((item) => item.id === activeSheet.id);
      if (!lang) return null;
      return {
        backLabel: 'Back to Problems',
        badgeText: lang.short,
        badgeColor: lang.color,
        badgeBg: lang.bgTint,
        title: `${lang.name} Practice Track`,
        subtitle: lang.description,
        problems: lang.problems || [],
        solvedCount: lang.solvedCount,
        totalProblems: lang.totalProblems,
        progressPct: lang.progressPct,
        earnedXp: lang.earnedXp,
        totalXp: lang.totalXp,
      };
    }

    if (activeSheet.kind === 'challenge') {
      const ch = data.challenges?.find((item) => item.id === activeSheet.id);
      if (!ch) return null;
      const earnedXp = (ch.problems || []).reduce((s, p) => (p.solved ? s + p.xp : s), 0);
      return {
        backLabel: 'Back to Challenges',
        badgeText: 'CH',
        badgeColor: 'var(--accent-text)',
        badgeBg: 'var(--accent-soft-2)',
        title: ch.title,
        subtitle: `${ch.schedule} · ${ch.platform}`,
        problems: ch.problems || [],
        solvedCount: ch.solvedCount,
        totalProblems: ch.totalProblems,
        progressPct: ch.progressPct,
        earnedXp,
        totalXp: ch.totalXp,
      };
    }

    if (activeSheet.kind === 'dsa') {
      for (const sec of data.dsaSections || []) {
        const topic = sec.topics?.find((t) => t.id === activeSheet.id);
        if (topic) {
          return {
            backLabel: 'Back to Practice DSA',
            badgeText: topic.short,
            badgeColor: 'var(--accent-text)',
            badgeBg: 'var(--accent-soft-2)',
            title: `${topic.name} Sheet`,
            subtitle: `${sec.section} · ${topic.subTopicCount} sub-topics`,
            problems: topic.problems || [],
            solvedCount: topic.solvedCount,
            totalProblems: topic.totalProblems,
            progressPct: topic.progressPct,
            earnedXp: topic.earnedXp,
            totalXp: topic.totalXp,
          };
        }
      }
      return null;
    }

    if (activeSheet.kind === 'roadmapLevel') {
      const rm = data.roadmaps?.find((r) => r.id === activeSheet.id);
      const lvl = rm?.levels?.find((l) => l.id === activeSheet.levelId);
      if (!rm || !lvl) return null;
      return {
        backLabel: `Back to ${rm.name}`,
        badgeText: `L${lvl.number}`,
        badgeColor: 'var(--accent-text)',
        badgeBg: 'var(--accent-soft-2)',
        title: lvl.title,
        subtitle: `${rm.name} · +${lvl.totalXp} XP Level`,
        problems: lvl.problems || [],
        solvedCount: lvl.solvedCount,
        totalProblems: lvl.totalProblems,
        progressPct: lvl.progressPct,
        earnedXp: lvl.earnedXp,
        totalXp: lvl.totalXp,
      };
    }

    return null;
  }, [data, activeSheet]);

  const sheetTopics = useMemo(() => {
    if (!resolvedSheet) return [];
    return [...new Set(resolvedSheet.problems.map((p) => p.topic))].sort();
  }, [resolvedSheet]);

  const filteredSheetProblems = useMemo(() => {
    if (!resolvedSheet) return [];
    return resolvedSheet.problems.filter((p) => {
      if (probSearch.trim()) {
        const q = probSearch.toLowerCase();
        if (!p.title.toLowerCase().includes(q) && !p.topic.toLowerCase().includes(q)) return false;
      }
      if (probDiff !== 'all' && p.difficulty !== probDiff) return false;
      if (probTopic !== 'all' && p.topic !== probTopic) return false;
      return true;
    });
  }, [resolvedSheet, probSearch, probDiff, probTopic]);

  const filteredCompanies = useMemo(() => {
    const list = data?.companies || [];
    const filtered = list.filter((c) => {
      if (companySearch.trim()) {
        const q = companySearch.toLowerCase();
        if (!c.name.toLowerCase().includes(q) && !c.track.toLowerCase().includes(q)) return false;
      }
      if (statusFilter === 'completed' && !c.completed) return false;
      if (statusFilter === 'in_progress' && (c.solvedCount === 0 || c.completed)) return false;
      if (statusFilter === 'not_started' && c.solvedCount > 0) return false;
      if (difficultyFilter === 'easy' && c.easyCount === 0) return false;
      if (difficultyFilter === 'medium' && c.medCount === 0) return false;
      if (difficultyFilter === 'hard' && c.hardCount === 0) return false;
      return true;
    });

    if (sortBy === 'progress_desc') return [...filtered].sort((a, b) => b.progressPct - a.progressPct);
    if (sortBy === 'problems_desc') return [...filtered].sort((a, b) => b.totalProblems - a.totalProblems);
    if (sortBy === 'xp_desc') return [...filtered].sort((a, b) => b.totalXp - a.totalXp);
    return filtered;
  }, [data, companySearch, statusFilter, difficultyFilter, sortBy]);

  const filteredBoard = useMemo(() => {
    const rows = data?.board || [];
    return rows.filter((r) => {
      if (boardClass !== 'all' && r.class !== boardClass) return false;
      if (boardSearch.trim()) {
        const q = boardSearch.toLowerCase();
        if (
          !(r.name || '').toLowerCase().includes(q) &&
          !(r.roll_no || '').toLowerCase().includes(q) &&
          !(r.reg_no || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [data, boardSearch, boardClass]);

  const filteredStaffStudents = useMemo(() => {
    const list = staffOverview?.students || [];
    return list.filter((s) => {
      if (staffClassFilter !== 'all' && s.class !== staffClassFilter) return false;
      if (staffReadiness === 'ready' && !s.ready) return false;
      if (staffReadiness === 'active' && s.combinedTotalSolved === 0 && s.connectedCount === 0) return false;
      if (staffReadiness === 'needs_attention' && s.hireScore >= 40) return false;
      if (staffSearch.trim()) {
        const q = staffSearch.toLowerCase();
        if (
          !(s.name || '').toLowerCase().includes(q) &&
          !(s.roll_no || '').toLowerCase().includes(q) &&
          !(s.reg_no || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [staffOverview, staffSearch, staffClassFilter, staffReadiness]);

  const exportStaffCsv = () => {
    if (!filteredStaffStudents.length) return;
    const headers = ['Roll No', 'Register No', 'Name', 'Class', 'Batch', 'HireScore', 'Status', 'Coding DNA %', 'LeetCode', 'GeeksforGeeks', 'Codeforces', 'HackerRank', 'Sheet Solved', 'External Solved', 'Total Solved', 'Total XP'];
    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredStaffStudents.map((st) => [
      st.roll_no,
      st.reg_no,
      st.name,
      st.class,
      st.batch,
      st.hireScore,
      st.ready ? 'Ready' : 'Building',
      st.codingDnaOverall,
      st.platforms?.leetcode ?? '',
      st.platforms?.geeksforgeeks ?? '',
      st.platforms?.codeforces ?? '',
      st.platforms?.hackerrank ?? '',
      st.uniqueSolvedCount,
      st.externalTotalSolved,
      st.combinedTotalSolved,
      st.xpEarned,
    ].map(csvCell).join(','));

    const csv = [headers.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `placement-readiness-${(staffOverview?.scope || 'cse').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(calMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      const dateStr = `${calYear}-${mStr}-${dStr}`;
      cells.push({
        day: d,
        dateStr,
        count: data?.activityByDate?.[dateStr] || 0,
        isToday: dateStr === data?.summary?.todayStr,
      });
    }
    return cells;
  }, [calYear, calMonth, data]);

  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
    else setCalMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
    else setCalMonth((m) => m + 1);
  };

  const summary = data?.summary || {};
  const connectedCount = useMemo(
    () => Object.values(data?.connectedPlatforms || {}).filter((p) => p?.connected).length,
    [data]
  );

  const dsaOverview = useMemo(() => {
    const allTopics = (data?.dsaSections || []).flatMap((s) => s.topics || []);
    const masteredTopics = allTopics.filter((t) => t.completed).length;
    const pct = summary.uniqueTotalCount > 0 ? Math.round((summary.uniqueSolvedCount / summary.uniqueTotalCount) * 100) : 0;
    return { pct, masteredTopics, totalTopics: allTopics.length };
  }, [data, summary]);

  const selectedRoadmap = useMemo(() => {
    if (!selectedRoadmapId || !data?.roadmaps) return null;
    return data.roadmaps.find((r) => r.id === selectedRoadmapId) || null;
  }, [data, selectedRoadmapId]);

  const showSidebar = !isStaff && !activeSheet && ['problems', 'challenges', 'dsa', 'companies', 'roadmaps'].includes(activeTab);

  if (loading) {
    return (
      <div className="prep-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="prep-potd-pill">
              <RefreshCw size={13} className="spin" />
              <span>{isStaff ? 'Loading Department Placement Analytics...' : 'Loading Placement Prep Tracker...'}</span>
            </div>
            <h1 className="prep-title-lg">
              {isStaff ? 'Student Placement Readiness & Coding Analysis' : 'Placement Preparation Hub'}
            </h1>
            <p className="prep-subtitle">
              {isStaff ? 'Preparing student readiness, HireScores, and platform standings...' : 'Syncing coding sheets, roadmaps, and analytics...'}
            </p>
          </div>
        </div>

        <div className="prep-grid-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="prep-stat-tile" style={{ height: 82, opacity: 0.55 }}>
              <div style={{ width: '100%' }}>
                <div style={{ height: 12, width: '55%', borderRadius: 6, background: 'var(--bg-hover)', marginBottom: 8 }} />
                <div style={{ height: 22, width: '40%', borderRadius: 6, background: 'var(--bg-hover)' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError && ((isStaff && !staffOverview) || (!isStaff && !data))) {
    return (
      <div className="prep-page">
        <div className="prep-card" style={{ alignItems: 'center', textAlign: 'center', padding: 40, gap: 14 }}>
          <Info size={32} style={{ color: '#ef4444' }} />
          <h2 className="prep-title-md">Unable to Load Placement Tracker</h2>
          <p className="prep-subtitle">{loadError}</p>
          <button type="button" onClick={loadData} className="prep-btn-primary">
            <RefreshCw size={15} /> <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ADVISOR & HOD STAFF TRACKING VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  if (isStaff) {
    const ovSummary = staffOverview?.summary || {};
    return (
      <div className="prep-page">
        {toast && (
          <div className="prep-toast" style={{ background: toast.type === 'error' ? '#ef4444' : 'var(--accent-text)' }}>
            {toast.type === 'error' ? <Info size={16} /> : <CheckCircle2 size={16} />}
            <span>{toast.msg}</span>
          </div>
        )}

        {selectedStudentDetail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <button type="button" onClick={() => setSelectedStudentDetail(null)} className="prep-btn-secondary" style={{ fontWeight: 700 }}>
                <ArrowLeft size={15} />
                <span>Back to Student Placement Roster</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)', fontWeight: 600 }}>Switch Student:</span>
                <select
                  value={selectedStudentDetail.studentProfile?.user_id || ''}
                  onChange={(e) => e.target.value && inspectStudent(e.target.value)}
                  className="prep-select"
                  style={{ width: 250 }}
                >
                  {(staffOverview?.students || []).map((st) => (
                    <option key={st.user_id} value={st.user_id}>
                      {st.roll_no} · {st.name} ({st.hireScore}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingStudentDetail ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
                <RefreshCw size={28} style={{ color: 'var(--accent-text)' }} className="spin" />
              </div>
            ) : (
              <StudentDeepAnalysisPanel
                payload={selectedStudentDetail}
                readOnly
                studentHeader={selectedStudentDetail.studentProfile}
              />
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <div className="prep-potd-pill">
                  <Shield size={13} />
                  <span>
                    {staffOverview?.scope === 'DEPARTMENT'
                      ? 'HOD & Admin · Department Placement Tracking'
                      : `Class Advisor · ${staffOverview?.advisingClass || 'Assigned Class'} Placement Tracker`}
                  </span>
                </div>
                <h1 className="prep-title-lg">Student Placement Readiness &amp; Coding Analysis</h1>
                <p className="prep-subtitle">
                  Track every student&apos;s HireScore, multi-platform coding profiles (LeetCode, Codeforces, GeeksforGeeks, HackerRank), and inspect individual Spider Radar &amp; Round layouts.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" onClick={exportStaffCsv} className="prep-btn-secondary">
                  <Download size={14} /> <span>Export CSV</span>
                </button>
                <button type="button" onClick={loadData} className="prep-sync-btn">
                  <RefreshCw size={14} /> <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="prep-grid-4">
              <div className="prep-stat-tile">
                <div className="prep-icon-box" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)', border: 'none' }}>
                  <Users size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Students Tracked</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--color-text)' }}>{ovSummary.totalStudents || 0}</div>
                </div>
              </div>
              <div className="prep-stat-tile">
                <CircularRing pct={ovSummary.avgHireScore || 0} size={52} stroke={5} />
                <div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Avg HireScore</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--color-text)' }}>{ovSummary.avgHireScore || 0} / 100</div>
                </div>
              </div>
              <div className="prep-stat-tile">
                <div className="prep-icon-box" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)', border: 'none' }}>
                  <UserCheck size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Placement Ready</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-text)' }}>{ovSummary.readyCount || 0}</div>
                </div>
              </div>
              <div className="prep-stat-tile">
                <div className="prep-icon-box" style={{ backgroundColor: 'rgba(59,130,246,0.12)', color: '#3b82f6', border: 'none' }}>
                  <Code2 size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Active Coders</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--color-text)' }}>{ovSummary.activeCoders || 0}</div>
                </div>
              </div>
            </div>

            {/* Cohort Weak DSA Areas Overview */}
            {(staffOverview?.cohortSkillsSummary || []).length > 0 && (
              <div className="prep-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <h3 className="prep-title-md">
                    {staffOverview?.scope === 'DEPARTMENT' ? 'Department' : staffOverview?.advisingClass} Cohort Topic Coverage (Lowest First)
                  </h3>
                  <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Identifies weak topics requiring lab/practice focus</span>
                </div>
                <div className="prep-grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
                  {staffOverview.cohortSkillsSummary.map((sk) => (
                    <div key={sk.name} className="prep-stat-tile" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{sk.name}</span>
                        <span style={{ fontWeight: 800, color: sk.avgPct >= 40 ? 'var(--accent-text)' : '#d97706' }}>{sk.avgPct}%</span>
                      </div>
                      <div className="prep-progress-track" style={{ height: 6 }}>
                        <div className="prep-progress-fill" style={{ width: `${sk.avgPct}%`, backgroundColor: sk.avgPct >= 40 ? 'var(--accent-text)' : '#d97706' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="prep-filter-bar" style={{ gridTemplateColumns: staffOverview?.scope === 'DEPARTMENT' ? '1.5fr 1fr 1fr' : '2fr 1fr' }}>
              <div className="prep-input-wrap">
                <Search size={15} className="prep-input-icon" />
                <input
                  type="text"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder="Search student name, roll no, or register no..."
                  className="prep-input with-icon"
                />
              </div>

              {staffOverview?.scope === 'DEPARTMENT' && (
                <select value={staffClassFilter} onChange={(e) => setStaffClassFilter(e.target.value)} className="prep-select">
                  <option value="all">All CSE Sections</option>
                  {['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'].map((cls) => (
                    <option key={cls} value={cls}>{cls}</option>
                  ))}
                </select>
              )}

              <select value={staffReadiness} onChange={(e) => setStaffReadiness(e.target.value)} className="prep-select">
                <option value="all">All Students ({(staffOverview?.students || []).length})</option>
                <option value="ready">Placement Ready (80+)</option>
                <option value="active">Active Coders</option>
                <option value="needs_attention">Needs Attention (&lt;40)</option>
              </select>
            </div>

            <div className="prep-table-wrap">
              <table className="prep-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>HireScore Round</th>
                    <th>Coding DNA</th>
                    <th>Linked Platforms (LC / GfG / CF / HR)</th>
                    <th>XP &amp; Solved</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaffStudents.slice(0, staffVisibleCount).map((st) => (
                    <tr key={st.user_id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{st.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                          {st.roll_no} · {st.reg_no}
                        </div>
                      </td>
                      <td>
                        <span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                          {st.class}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <CircularRing pct={st.hireScore} size={44} stroke={4} strokeColor={st.ready ? 'var(--accent-text)' : '#d97706'} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: st.ready ? 'var(--accent-text)' : 'var(--color-text-muted)' }}>
                            {st.ready ? 'Ready' : 'Building'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="prep-badge" style={{ backgroundColor: st.codingDnaOverall >= 45 ? 'var(--accent-soft-2)' : 'rgba(245,158,11,0.14)', color: st.codingDnaOverall >= 45 ? 'var(--accent-text)' : '#d97706' }}>
                          {st.codingDnaOverall}% DNA
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
                          {[
                            { tag: 'LC', val: st.platforms?.leetcode, color: '#d97706' },
                            { tag: 'GFG', val: st.platforms?.geeksforgeeks, color: '#16a34a' },
                            { tag: 'CF', val: st.platforms?.codeforces, color: '#3b82f6' },
                            { tag: 'HR', val: st.platforms?.hackerrank, color: '#10b981' },
                          ].map((p) => (
                            <span
                              key={p.tag}
                              style={{
                                padding: '2px 7px',
                                borderRadius: 6,
                                border: '1px solid var(--border)',
                                color: p.val !== null ? p.color : 'var(--color-text-muted)',
                                fontWeight: 700,
                              }}
                            >
                              {p.tag}: {p.val !== null ? p.val : '—'}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: 'var(--accent-text)' }}>{st.xpEarned} XP</div>
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                          {st.combinedTotalSolved} solved ({st.easySolved}E / {st.medSolved}M / {st.hardSolved}H)
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => inspectStudent(st.user_id)}
                          className="prep-btn-primary"
                          style={{ padding: '7px 12px', fontSize: 12 }}
                        >
                          View Analysis →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredStaffStudents.length > staffVisibleCount && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                  Showing {Math.min(staffVisibleCount, filteredStaffStudents.length)} of {filteredStaffStudents.length} students
                </span>
                <button
                  type="button"
                  onClick={() => setStaffVisibleCount((c) => c + 50)}
                  className="prep-btn-secondary"
                >
                  Load 50 More
                </button>
                <button
                  type="button"
                  onClick={() => setStaffVisibleCount(filteredStaffStudents.length)}
                  className="prep-btn-primary"
                  style={{ padding: '7px 14px', fontSize: 12 }}
                >
                  Show All ({filteredStaffStudents.length})
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STUDENT PLACEMENT PREP & ANALYTICS VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="prep-page">
      {toast && (
        <div className="prep-toast" style={{ background: toast.type === 'error' ? '#ef4444' : 'var(--accent-text)' }}>
          {toast.type === 'error' ? <Info size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Navigation Pill Bar */}
      <div className="prep-topbar">
        <div className="prep-tabs">
          {STUDENT_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setActiveSheet(null);
                  if (tab.id !== 'roadmaps') setSelectedRoadmapId(null);
                }}
                className={`prep-tab-btn ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/platforms" className="prep-sync-btn" style={{ borderColor: 'var(--border)', color: 'var(--color-text)' }}>
            <Code2 size={14} /> <span>All Platforms ({connectedCount}/4)</span>
          </Link>
          {connectedCount > 0 ? (
            <button type="button" onClick={handleSyncAllPlatforms} disabled={syncingAll} className="prep-sync-btn">
              <RefreshCw size={14} className={syncingAll ? 'spin' : ''} />
              <span>{syncingAll ? 'Syncing Platforms...' : 'Sync All Platforms'}</span>
            </button>
          ) : (
            <Link to="/platforms" className="prep-sync-btn warn">
              <ExternalLink size={14} />
              <span>Link Coding Profiles</span>
            </Link>
          )}
        </div>
      </div>

      {/* Main Content + Right Sidebar */}
      <div className={`prep-layout ${showSidebar ? '' : 'full'}`}>
        <div className="prep-main">
          {resolvedSheet ? (
            /* SHARED MULTI-PLATFORM PROBLEM SHEET */
            <>
              <div className="prep-card">
                <button
                  type="button"
                  onClick={() => setActiveSheet(null)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--accent-text)',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    marginBottom: 14,
                    width: 'fit-content',
                  }}
                >
                  <ArrowLeft size={15} />
                  <span>{resolvedSheet.backLabel}</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      className="prep-icon-box"
                      style={{ width: 54, height: 54, fontSize: 18, backgroundColor: resolvedSheet.badgeBg, color: resolvedSheet.badgeColor }}
                    >
                      {resolvedSheet.badgeText}
                    </div>
                    <div>
                      <h1 className="prep-title-lg">{resolvedSheet.title}</h1>
                      <p className="prep-subtitle">{resolvedSheet.subtitle}</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-text)' }}>
                        {resolvedSheet.solvedCount} / {resolvedSheet.totalProblems} Solved
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                        {resolvedSheet.earnedXp} / {resolvedSheet.totalXp} XP Earned
                      </div>
                    </div>
                    <CircularRing pct={resolvedSheet.progressPct} size={64} stroke={6} />
                  </div>
                </div>

                <div className="prep-filter-bar-3">
                  <div className="prep-input-wrap">
                    <Search size={15} className="prep-input-icon" />
                    <input
                      type="text"
                      value={probSearch}
                      onChange={(e) => setProbSearch(e.target.value)}
                      placeholder="Search problem or topic..."
                      className="prep-input with-icon"
                    />
                  </div>
                  <select value={probTopic} onChange={(e) => setProbTopic(e.target.value)} className="prep-select">
                    <option value="all">All Topics ({resolvedSheet.problems.length})</option>
                    {sheetTopics.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select value={probDiff} onChange={(e) => setProbDiff(e.target.value)} className="prep-select">
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="prep-problem-list">
                {filteredSheetProblems.length === 0 ? (
                  <div style={{ padding: 36, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13 }}>
                    No problems match your filters.
                  </div>
                ) : (
                  filteredSheetProblems.map((p, idx) => {
                    const dStyle = DIFF_STYLE[p.difficulty] || DIFF_STYLE.Easy;
                    const isBusy = togglingId === p.id;
                    return (
                      <div key={p.id} className={`prep-problem-row ${p.solved ? 'solved' : ''}`}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flex: 1 }}>
                          <button
                            type="button"
                            onClick={() => handleToggleProblem(p)}
                            disabled={isBusy}
                            title={p.solved ? 'Mark as unsolved' : 'Mark as solved'}
                            className={`prep-check-btn ${p.solved ? 'solved' : ''}`}
                          >
                            {p.solved && <Check size={14} strokeWidth={3} />}
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>#{idx + 1}</span>
                              <a
                                href={p.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ fontSize: 14, fontWeight: 700, color: p.solved ? 'var(--accent-text)' : 'var(--color-text)', textDecoration: 'none' }}
                              >
                                {p.title}
                              </a>
                            </div>
                            <div className="prep-badge-row" style={{ marginTop: 5 }}>
                              <span className="prep-badge" style={{ backgroundColor: dStyle.bg, color: dStyle.color, border: `1px solid ${dStyle.border}` }}>
                                {p.difficulty}
                              </span>
                              <span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                                {p.topic}
                              </span>
                              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-text)' }}>+{p.xp} XP</span>
                              {p.solved && p.solvedDate && (
                                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>· Solved {p.solvedDate}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="prep-actions-row">
                          <PlatformLinksRow problem={p} />
                          <button
                            type="button"
                            onClick={() => handleToggleProblem(p)}
                            disabled={isBusy}
                            className={`prep-btn-secondary ${p.solved ? 'solved' : ''}`}
                          >
                            {isBusy ? 'Saving...' : p.solved ? 'Solved ✓' : 'Mark Solved'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              {/* TAB 1: PROBLEMS */}
              {activeTab === 'problems' && (
                <>
                  {data?.problemOfTheDay && (
                    <div className="prep-potd-card">
                      <div>
                        <div className="prep-potd-pill">
                          <Sparkles size={13} />
                          <span>Problem of the Day · Multi-Platform Spotlight</span>
                        </div>
                        <h2 className="prep-title-lg">{data.problemOfTheDay.title}</h2>
                        <div className="prep-badge-row">
                          <span
                            className="prep-badge"
                            style={{
                              backgroundColor: (DIFF_STYLE[data.problemOfTheDay.difficulty] || DIFF_STYLE.Medium).bg,
                              color: (DIFF_STYLE[data.problemOfTheDay.difficulty] || DIFF_STYLE.Medium).color,
                              border: `1px solid ${(DIFF_STYLE[data.problemOfTheDay.difficulty] || DIFF_STYLE.Medium).border}`,
                            }}
                          >
                            {data.problemOfTheDay.difficulty}
                          </span>
                          <span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                            {data.problemOfTheDay.topic}
                          </span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-text)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Star size={14} /> +{data.problemOfTheDay.xp} XP Reward
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                        <PlatformLinksRow problem={data.problemOfTheDay} />
                        <button
                          type="button"
                          onClick={() => handleToggleProblem(data.problemOfTheDay)}
                          disabled={togglingId === data.problemOfTheDay.id}
                          className={data.problemOfTheDay.solved ? 'prep-btn-secondary solved' : 'prep-btn-primary'}
                        >
                          {data.problemOfTheDay.solved ? 'Completed ✓' : 'Mark Solved'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <div style={{ marginBottom: 14 }}>
                      <h2 className="prep-title-lg">Practice By Language</h2>
                      <p className="prep-subtitle">
                        {(data?.languageTracks || []).length} Languages · Solve across LeetCode, GeeksforGeeks, Codeforces &amp; HackerRank
                      </p>
                    </div>

                    <div className="prep-grid-2">
                      {(data?.languageTracks || []).map((lang) => (
                        <div key={lang.id} className="prep-card">
                          <div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <div className="prep-icon-box" style={{ backgroundColor: lang.bgTint, color: lang.color }}>
                                  {lang.short}
                                </div>
                                <div>
                                  <h3 className="prep-title-md">{lang.name}</h3>
                                  <p className="prep-subtitle">{lang.description}</p>
                                </div>
                              </div>
                              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent-text)' }}>{lang.progressPct}%</span>
                            </div>

                            <div className="prep-badge-row" style={{ marginTop: 14 }}>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>Easy {lang.easyCount}</span>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>Med {lang.medCount}</span>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>Hard {lang.hardCount}</span>
                            </div>

                            <div className="prep-progress-wrap">
                              <div className="prep-progress-meta">
                                <span>{lang.solvedCount} / {lang.totalProblems} Problems Solved</span>
                                <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{lang.totalXp} XP</span>
                              </div>
                              <div className="prep-progress-track">
                                <div className="prep-progress-fill" style={{ width: `${lang.progressPct}%` }} />
                              </div>
                            </div>
                          </div>

                          <button type="button" onClick={() => openSheet({ kind: 'language', id: lang.id })} className="prep-btn-primary prep-btn-full">
                            Start Learning
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2: CHALLENGES */}
              {activeTab === 'challenges' && (
                <>
                  <div className="prep-hirescore" style={{ padding: '24px 26px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                      <div>
                        <h2 style={{ fontSize: 26, fontWeight: 900, margin: 0 }}>Compete. Climb. Win.</h2>
                        <p style={{ fontSize: 13, opacity: 0.9, margin: '6px 0 0', maxWidth: 520 }}>
                          Practice curated placement contests across LeetCode, Codeforces, GeeksforGeeks, and HackerRank to boost your HireScore.
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        {[
                          { label: 'Live', val: (data?.challenges || []).filter((c) => c.status === 'LIVE').length },
                          { label: 'Upcoming', val: (data?.challenges || []).filter((c) => c.status === 'UPCOMING').length },
                          { label: 'Total', val: (data?.challenges || []).length },
                        ].map((b) => (
                          <div key={b.label} className="prep-tier-box" style={{ minWidth: 74 }}>
                            <div style={{ fontSize: 20, fontWeight: 900 }}>{b.val}</div>
                            <div style={{ fontSize: 11, opacity: 0.85 }}>{b.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="prep-grid-2">
                    {(data?.challenges || []).map((ch) => (
                      <div key={ch.id} className="prep-card">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                            <span
                              className="prep-badge"
                              style={{
                                backgroundColor: ch.status === 'LIVE' ? 'var(--accent-soft-2)' : 'var(--bg-hover)',
                                color: ch.status === 'LIVE' ? 'var(--accent-text)' : 'var(--color-text-muted)',
                              }}
                            >
                              {ch.status}
                            </span>
                            <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 600 }}>{ch.schedule}</span>
                          </div>
                          <h3 className="prep-title-md">{ch.title}</h3>
                          <p className="prep-subtitle">{ch.description}</p>
                          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-text)', marginTop: 10 }}>{ch.platform}</div>

                          <div className="prep-progress-wrap">
                            <div className="prep-progress-meta">
                              <span>{ch.solvedCount} / {ch.totalProblems} Problems</span>
                              <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{ch.totalXp} XP</span>
                            </div>
                            <div className="prep-progress-track">
                              <div className="prep-progress-fill" style={{ width: `${ch.progressPct}%` }} />
                            </div>
                          </div>
                        </div>

                        <button type="button" onClick={() => openSheet({ kind: 'challenge', id: ch.id })} className="prep-btn-primary prep-btn-full">
                          Open Challenge Set →
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TAB 3: PRACTICE DSA */}
              {activeTab === 'dsa' && (
                <>
                  <div className="prep-card">
                    <div style={{ marginBottom: 14 }}>
                      <h2 className="prep-title-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Sparkles size={20} style={{ color: 'var(--accent-text)' }} />
                        <span>Your DSA Learning Progress</span>
                      </h2>
                      <p className="prep-subtitle">Master Data Structures &amp; Algorithms topic by topic with multi-platform coding links.</p>
                    </div>

                    <div className="prep-grid-3">
                      <div className="prep-stat-tile">
                        <CircularRing pct={dsaOverview.pct} size={56} stroke={6} />
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Overall Mastery</div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--color-text)' }}>{dsaOverview.pct}% Complete</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <div className="prep-icon-box" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)', border: 'none' }}>
                          <BookOpen size={20} />
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Topics Mastered</div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--color-text)' }}>
                            {dsaOverview.masteredTopics} / {dsaOverview.totalTopics}
                          </div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <div className="prep-icon-box" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)', border: 'none' }}>
                          <CheckCircle2 size={20} />
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Problems Solved</div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--color-text)' }}>
                            {summary.uniqueSolvedCount || 0} / {summary.uniqueTotalCount || 0}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {(data?.dsaSections || []).map((section) => (
                    <div key={section.section}>
                      <div style={{ marginBottom: 12 }}>
                        <h3 className="prep-title-md">{section.section}</h3>
                        <p className="prep-subtitle">{section.topicCount} DSA Topics · {section.totalProblems} problems · {section.progressPct}% complete</p>
                      </div>

                      <div className="prep-grid-3">
                        {section.topics.map((topic) => (
                          <div key={topic.id} className="prep-card">
                            <div>
                              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                                <div>
                                  <h4 className="prep-title-md">{topic.name}</h4>
                                  <p className="prep-subtitle">{topic.subTopicCount} sub-topics · {topic.totalProblems} problems</p>
                                </div>
                                <div className="prep-icon-box" style={{ width: 40, height: 40, backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)', borderColor: 'var(--accent-border)' }}>
                                  {topic.short}
                                </div>
                              </div>

                              <div className="prep-badge-row">
                                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>Easy {topic.easyCount}</span>
                                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>Med {topic.medCount}</span>
                                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>Hard {topic.hardCount}</span>
                              </div>

                              <div className="prep-progress-wrap">
                                <div className="prep-progress-meta">
                                  <span>Progress</span>
                                  <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{topic.progressPct}%</span>
                                </div>
                                <div className="prep-progress-track">
                                  <div className="prep-progress-fill" style={{ width: `${topic.progressPct}%` }} />
                                </div>
                                <div className="prep-progress-meta" style={{ marginTop: 8, marginBottom: 0 }}>
                                  <span>{topic.solvedCount}/{topic.totalProblems} Solved</span>
                                  <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{topic.totalXp} XP</span>
                                </div>
                              </div>
                            </div>

                            <button type="button" onClick={() => openSheet({ kind: 'dsa', id: topic.id })} className="prep-btn-primary prep-btn-full">
                              Start Learning
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {/* TAB 4: COMPANIES */}
              {activeTab === 'companies' && (
                <>
                  <div className="prep-card">
                    <div style={{ marginBottom: 14 }}>
                      <h2 className="prep-title-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Sparkles size={20} style={{ color: 'var(--accent-text)' }} />
                        <span>Your Companies Learning Progress</span>
                      </h2>
                      <p className="prep-subtitle">Practice company-asked problems with direct links to LeetCode, GfG, Codeforces &amp; HackerRank.</p>
                    </div>

                    <div className="prep-grid-4">
                      <div className="prep-stat-tile">
                        <CircularRing pct={summary.overallPct || 0} size={52} stroke={5} />
                        <div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Overall Progress</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.overallPct || 0}%</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <BookOpen size={20} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.companiesPrepared || 0} / {summary.totalCompanies || 12}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Companies Prepared</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <Star size={20} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.xpEarned || 0}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Total XP</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <CheckCircle2 size={20} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.problemsCompleted || 0} / {summary.totalProblems || 0}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Problems Completed</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="prep-filter-bar">
                    <div className="prep-input-wrap">
                      <Search size={15} className="prep-input-icon" />
                      <input type="text" value={companySearch} onChange={(e) => setCompanySearch(e.target.value)} placeholder="Search companies..." className="prep-input with-icon" />
                    </div>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="prep-select">
                      <option value="all">All Status</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="not_started">Not Started</option>
                    </select>
                    <select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)} className="prep-select">
                      <option value="all">All Difficulties</option>
                      <option value="easy">Has Easy</option>
                      <option value="medium">Has Medium</option>
                      <option value="hard">Has Hard</option>
                    </select>
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="prep-select">
                      <option value="default">Default Order</option>
                      <option value="progress_desc">Highest Progress</option>
                      <option value="problems_desc">Most Problems</option>
                      <option value="xp_desc">Highest XP</option>
                    </select>
                  </div>

                  <div className="prep-grid-3">
                    {filteredCompanies.map((c) => (
                      <div key={c.id} className="prep-card">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div className="prep-icon-box" style={{ backgroundColor: c.bgTint, color: c.color }}>{c.short}</div>
                            <div style={{ minWidth: 0 }}>
                              <h3 className="prep-title-md">{c.name}</h3>
                              <p className="prep-subtitle">{c.track}</p>
                            </div>
                          </div>

                          <div className="prep-badge-row" style={{ marginTop: 14 }}>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>Easy {c.easyCount}</span>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>Med {c.medCount}</span>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>Hard {c.hardCount}</span>
                          </div>

                          <div className="prep-progress-wrap">
                            <div className="prep-progress-meta">
                              <span>Your Progress</span>
                              <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{c.progressPct}%</span>
                            </div>
                            <div className="prep-progress-track">
                              <div className="prep-progress-fill" style={{ width: `${c.progressPct}%` }} />
                            </div>
                            <p className="prep-subtitle" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: c.solvedCount > 0 ? 'var(--accent-text)' : 'var(--border-strong)' }} />
                              <span>{c.solvedCount} / {c.totalProblems} Problems Solved</span>
                            </p>
                          </div>
                        </div>

                        <div className="prep-card-footer">
                          <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Star size={14} /> {c.totalXp} XP
                          </span>
                          <button type="button" onClick={() => openSheet({ kind: 'company', id: c.id })} className="prep-btn-primary" style={{ padding: '8px 14px', fontSize: 12 }}>
                            Select Company
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TAB 5: ROADMAPS */}
              {activeTab === 'roadmaps' && (
                <>
                  {!selectedRoadmap ? (
                    <>
                      <div className="prep-card">
                        <h2 className="prep-title-lg">Start Your Journey</h2>
                        <p className="prep-subtitle">Choose a multi-level placement roadmap tailored to your goal and earn XP level by level.</p>
                      </div>

                      <div className="prep-grid-3">
                        {(data?.roadmaps || []).map((rm) => (
                          <div key={rm.id} className="prep-card">
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                                <span className="prep-badge" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)' }}>{rm.statusTag}</span>
                                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <Star size={14} /> {rm.earnedXp} / {rm.totalXp} XP
                                </span>
                              </div>

                              <h3 className="prep-title-md">{rm.name}</h3>
                              <p className="prep-subtitle" style={{ marginTop: 6 }}>{rm.description}</p>

                              <div className="prep-progress-wrap">
                                <div className="prep-progress-meta">
                                  <span>{rm.completedLevels} / {rm.totalLevels} Levels</span>
                                  <span>{rm.solvedProblems} / {rm.totalProblems} Problems</span>
                                </div>
                                <div className="prep-progress-track">
                                  <div className="prep-progress-fill" style={{ width: `${rm.progressPct}%` }} />
                                </div>
                              </div>
                            </div>

                            <button type="button" onClick={() => setSelectedRoadmapId(rm.id)} className="prep-btn-primary prep-btn-full">
                              {rm.progressPct > 0 ? 'Continue Roadmap →' : 'Select Roadmap'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="prep-card">
                        <button
                          type="button"
                          onClick={() => setSelectedRoadmapId(null)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 13,
                            fontWeight: 700,
                            color: 'var(--accent-text)',
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            marginBottom: 12,
                            width: 'fit-content',
                          }}
                        >
                          <ArrowLeft size={15} />
                          <span>Back to All Roadmaps</span>
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
                          <div style={{ maxWidth: 680 }}>
                            <h2 className="prep-title-lg">{selectedRoadmap.name}</h2>
                            <p className="prep-subtitle">{selectedRoadmap.description}</p>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--accent-text)' }}>
                                {selectedRoadmap.completedLevels} / {selectedRoadmap.totalLevels} Levels Completed
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)' }}>
                                {selectedRoadmap.earnedXp} / {selectedRoadmap.totalXp} XP Earned
                              </div>
                            </div>
                            <CircularRing pct={selectedRoadmap.progressPct} size={60} stroke={6} />
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {selectedRoadmap.levels.map((lvl) => (
                          <div key={lvl.id} className="prep-roadmap-step">
                            <div className="prep-roadmap-rail">
                              <div className={`prep-roadmap-node ${lvl.completed ? 'done' : ''}`}>
                                {lvl.completed ? <Check size={15} /> : lvl.number}
                              </div>
                              <div className="prep-roadmap-line" />
                            </div>

                            <div
                              className="prep-card"
                              style={{
                                flex: 1,
                                flexDirection: 'row',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 18,
                                borderColor: lvl.completed ? 'var(--accent-border-strong)' : 'var(--border)',
                              }}
                            >
                              <div style={{ flex: 1, minWidth: 240 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <h3 className="prep-title-md">{lvl.title}</h3>
                                  {lvl.completed && (
                                    <span className="prep-badge" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)' }}>
                                      Completed ✓
                                    </span>
                                  )}
                                </div>
                                <p className="prep-subtitle">{lvl.description}</p>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>
                                  <span>{lvl.solvedCount} / {lvl.totalProblems} Problems</span>
                                  <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>+{lvl.totalXp} XP</span>
                                </div>

                                <div className="prep-progress-wrap" style={{ marginTop: 10 }}>
                                  <div className="prep-progress-meta">
                                    <span>Progress</span>
                                    <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>{lvl.progressPct}%</span>
                                  </div>
                                  <div className="prep-progress-track">
                                    <div className="prep-progress-fill" style={{ width: `${lvl.progressPct}%` }} />
                                  </div>
                                </div>
                              </div>

                              <button type="button" onClick={() => openSheet({ kind: 'roadmapLevel', id: selectedRoadmap.id, levelId: lvl.id })} className="prep-btn-primary">
                                {lvl.solvedCount > 0 ? 'Continue Level →' : 'Explore Problems →'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}

              {/* TAB 6: ANALYSIS */}
              {activeTab === 'analysis' && (
                <StudentDeepAnalysisPanel
                  payload={data}
                  onToggleProblem={handleToggleProblem}
                  onJumpToCompany={(companyId) => {
                    setActiveTab('companies');
                    openSheet({ kind: 'company', id: companyId });
                  }}
                />
              )}

              {/* TAB 7: BOARD */}
              {activeTab === 'board' && (
                <>
                  <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                    <div>
                      <h2 className="prep-title-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Trophy size={20} style={{ color: 'var(--accent-text)' }} />
                        <span>Department Placement Prep Board</span>
                      </h2>
                      <p className="prep-subtitle">
                        Live department standings ranked by combined Placement Sheet XP and external coding scores (LeetCode, Codeforces, GfG, HackerRank).
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <input type="text" value={boardSearch} onChange={(e) => setBoardSearch(e.target.value)} placeholder="Search student or roll no..." className="prep-input" style={{ width: 210 }} />
                      <select value={boardClass} onChange={(e) => setBoardClass(e.target.value)} className="prep-select" style={{ width: 130 }}>
                        <option value="all">All Classes</option>
                        {['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'].map((cls) => <option key={cls} value={cls}>{cls}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="prep-table-wrap">
                    <table className="prep-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Student</th>
                          <th>Class</th>
                          <th>Sheet Solved</th>
                          <th>Platform Solved</th>
                          <th>Total XP</th>
                          <th>Active Days</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBoard.map((row) => {
                          const isMe = row.user_id === user?.id;
                          return (
                            <tr key={row.user_id} className={isMe ? 'is-me' : ''}>
                              <td style={{ fontWeight: 800, color: row.rank <= 3 ? 'var(--accent-text)' : 'var(--color-text)' }}>#{row.rank}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <span style={{ fontWeight: 700 }}>{row.name}</span>
                                  {isMe && <span className="prep-badge" style={{ backgroundColor: 'var(--accent-text)', color: '#ffffff', fontSize: 10 }}>YOU</span>}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{row.roll_no} · {row.reg_no}</div>
                              </td>
                              <td><span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>{row.class}</span></td>
                              <td style={{ fontWeight: 700 }}>{row.problemsSolved}</td>
                              <td style={{ fontWeight: 700 }}>{row.externalSolved || 0}</td>
                              <td style={{ fontWeight: 800, color: 'var(--accent-text)' }}>{row.xpEarned} XP</td>
                              <td style={{ color: 'var(--color-text-muted)' }}>{row.activeDays}d</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* PERSISTENT RIGHT SIDEBAR */}
        {showSidebar && (
          <aside className="prep-sidebar">
            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)' }}>Activity Calendar</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--color-text)' }}>
                  <button type="button" onClick={prevMonth} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 3 }}>
                    <ChevronLeft size={14} />
                  </button>
                  <span style={{ minWidth: 36, textAlign: 'center' }}>{MONTH_NAMES[calMonth]}</span>
                  <button type="button" onClick={nextMonth} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 3 }}>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              <div className="prep-cal-grid" style={{ fontSize: 10, fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: 6 }}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}
              </div>

              <div className="prep-cal-grid">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} />;
                  let bg = 'transparent';
                  let color = 'var(--color-text)';
                  if (cell.count > 0) { bg = cell.count >= 3 ? 'var(--accent-active)' : 'var(--accent-text)'; color = '#ffffff'; }
                  else if (cell.isToday) { bg = 'var(--accent-text)'; color = '#ffffff'; }
                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.dateStr}: ${cell.count} problem(s)`}
                      className="prep-cal-cell"
                      style={{ backgroundColor: bg, color, outline: cell.isToday ? '2px solid var(--accent-border-strong)' : undefined }}
                    >
                      {cell.day}
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 10, fontSize: 10, color: 'var(--color-text-muted)' }}>
                <span>Less</span>
                <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: 'var(--bg-hover)' }} />
                <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: 'var(--accent-border-strong)' }} />
                <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: 'var(--accent-text)' }} />
                <span>More</span>
              </div>
            </div>

            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)' }}>Daily Goal</span>
                <button type="button" onClick={() => setShowGoalModal(true)} style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-text)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                  View
                </button>
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '0 0 10px' }}>Solve {summary.dailyGoalTarget || 3} problems today.</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="prep-progress-track" style={{ flex: 1 }}>
                  <div
                    className="prep-progress-fill"
                    style={{ width: `${Math.min(100, Math.round(((summary.todaySolvedCount || 0) / Math.max(1, summary.dailyGoalTarget || 3)) * 100))}%` }}
                  />
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text)' }}>
                  {summary.todaySolvedCount || 0} / {summary.dailyGoalTarget || 3}
                </span>
              </div>
            </div>

            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 800, color: 'var(--color-text)', marginBottom: 10 }}>
                <Flame size={15} style={{ color: 'var(--accent-text)' }} />
                <span>Streak Heatmap</span>
              </div>
              <div className="prep-heat-grid">
                {(data?.streakHeatmap || []).map((cell) => (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} solved`}
                    className="prep-heat-cell"
                    style={{
                      backgroundColor: cell.count >= 3 ? 'var(--accent-active)' : cell.count > 0 ? 'var(--accent-text)' : 'var(--bg-hover)',
                      border: cell.isToday ? '1.5px solid var(--accent-primary)' : '1px solid transparent',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="prep-mini-stats">
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-text)' }}>{summary.currentStreak || 0}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Current Streak</div>
              </div>
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-text)' }}>{summary.longestStreak || 0}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Longest Streak</div>
              </div>
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-text)' }}>{summary.combinedTotalSolved || 0}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Total Solved</div>
              </div>
            </div>

            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)' }}>Coding Platforms</span>
                <Link to="/platforms" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-text)', textDecoration: 'none' }}>Manage</Link>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {PLATFORM_META.map((pm) => {
                  const info = data?.connectedPlatforms?.[pm.key];
                  const val = info?.connected ? (info.solvedProblems ?? ((info.easySolved || 0) + (info.mediumSolved || 0) + (info.hardSolved || 0))) : null;
                  return (
                    <div key={pm.key} style={{ padding: '7px 9px', borderRadius: 10, border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)', fontSize: 11 }}>
                      <div style={{ fontWeight: 800, color: pm.color }}>{pm.short}</div>
                      <div style={{ color: 'var(--color-text-muted)', marginTop: 2 }}>
                        {val !== null ? `${val} solved` : 'Not linked'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Daily Goal Modal */}
      {showGoalModal && (
        <div className="prep-modal-backdrop" onClick={() => setShowGoalModal(false)}>
          <div className="prep-modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <h3 className="prep-title-md">Daily Placement Goal</h3>
              <button type="button" onClick={() => setShowGoalModal(false)} className="prep-btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>Close</button>
            </div>
            <p className="prep-subtitle" style={{ marginBottom: 14 }}>
              You have completed <strong>{summary.todaySolvedCount || 0}</strong> of <strong>{summary.dailyGoalTarget || 3}</strong> problems today.
              Pick any recommended problem below across LeetCode, GfG, Codeforces, or HackerRank:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(data?.analysis?.todayMission || []).map((m) => (
                <div key={m.id} className="prep-stat-tile" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>{m.title}</span>
                    <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)' }}>+{m.xp} XP</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{m.topic} · {m.difficulty}</div>
                  <PlatformLinksRow problem={m} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
