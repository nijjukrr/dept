import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, BookOpen, Star, CheckCircle2, Circle, Search,
  ChevronLeft, ChevronRight, ExternalLink, ArrowLeft, Flame,
  Coins, RefreshCw, Info, Check, Code2, Layers, Building2,
  Map as MapIcon, BarChart3, Trophy, Target, TrendingUp, AlertCircle
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import './PlacementPrep.css';

const DIFF_STYLE = {
  Easy: { bg: 'rgba(16, 185, 129, 0.14)', color: '#10b981', border: 'rgba(16, 185, 129, 0.28)' },
  Medium: { bg: 'rgba(245, 158, 11, 0.14)', color: '#d97706', border: 'rgba(245, 158, 11, 0.28)' },
  Hard: { bg: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: 'rgba(239, 68, 68, 0.28)' },
};

const TIER_BADGE = {
  STRONG: { bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981' },
  GOOD: { bg: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' },
  GROWING: { bg: 'rgba(245, 158, 11, 0.15)', color: '#d97706' },
  'NOT STARTED': { bg: 'rgba(100, 116, 139, 0.14)', color: 'var(--color-text-muted)' },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const TABS = [
  { id: 'problems', label: 'Problems', icon: Code2 },
  { id: 'dsa', label: 'Practice DSA', icon: Layers },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'roadmaps', label: 'Roadmaps', icon: MapIcon },
  { id: 'analysis', label: 'Analysis', icon: BarChart3 },
  { id: 'board', label: 'Board', icon: Trophy },
];

function CircularRing({
  pct = 0,
  size = 84,
  stroke = 8,
  trackColor = 'rgba(148,163,184,0.2)',
  strokeColor = '#16a34a',
  textColor = 'var(--color-text)',
  subtext,
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c - (clamped / 100) * c;

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <span style={{ fontWeight: 800, lineHeight: 1, fontSize: Math.round(size * 0.22), color: textColor }}>
          {clamped}%
        </span>
        {subtext && (
          <span style={{ fontSize: 10, marginTop: 2, opacity: 0.85, color: textColor }}>
            {subtext}
          </span>
        )}
      </div>
    </div>
  );
}

function DifficultyDonut({ easySolved, medSolved, hardSolved }) {
  const total = easySolved + medSolved + hardSolved;
  const size = 160;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const segments = total > 0
    ? [
        { label: 'Easy', val: easySolved, color: '#10b981' },
        { label: 'Medium', val: medSolved, color: '#f59e0b' },
        { label: 'Hard', val: hardSolved, color: '#ef4444' },
      ]
    : [];

  let cumulative = 0;

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth={stroke} />
        {segments.map((seg) => {
          if (seg.val <= 0) return null;
          const frac = seg.val / total;
          const dash = frac * c;
          const gap = c - dash;
          const rotateDeg = (cumulative / total) * 360;
          cumulative += seg.val;
          return (
            <circle
              key={seg.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${gap}`}
              transform={`rotate(${rotateDeg} ${size / 2} ${size / 2})`}
            />
          );
        })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: 26, fontWeight: 800, color: 'var(--color-text)' }}>{total}</span>
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)' }}>
          Solved
        </span>
      </div>
    </div>
  );
}

function SkillsRadarSvg({ skills = [] }) {
  const count = skills.length || 5;
  const cx = 130;
  const cy = 120;
  const maxR = 76;

  const angleFor = (idx) => (Math.PI * 2 * idx) / count - Math.PI / 2;
  const pointAt = (idx, ratio) => {
    const a = angleFor(idx);
    return [cx + Math.cos(a) * maxR * ratio, cy + Math.sin(a) * maxR * ratio];
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = skills.map((s, i) => pointAt(i, Math.max(0.08, (s.pct || 0) / 100)));
  const polyPoints = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 260 245" style={{ width: '100%', maxWidth: 260, margin: '0 auto', display: 'block' }}>
      {rings.map((ring) => {
        const pts = Array.from({ length: count }, (_, i) => pointAt(i, ring))
          .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeDasharray={ring < 1 ? '3 3' : undefined}
          />
        );
      })}
      {Array.from({ length: count }, (_, i) => {
        const [x2, y2] = pointAt(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--border-strong)" strokeWidth="1" />;
      })}
      {skills.length > 0 && (
        <>
          <polygon points={polyPoints} fill="rgba(22, 163, 74, 0.22)" stroke="#16a34a" strokeWidth="2" />
          {dataPoints.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4" fill="#16a34a" stroke="#ffffff" strokeWidth="1.5" />
          ))}
        </>
      )}
      {skills.map((s, i) => {
        const [lx, ly] = pointAt(i, 1.24);
        const shortLabel = s.name.split('&')[0].trim().slice(0, 12);
        return (
          <text
            key={s.name}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="10"
            fontWeight="600"
            fill="var(--color-text-muted)"
          >
            {shortLabel}
          </text>
        );
      })}
    </svg>
  );
}

export default function PlacementPrep() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('problems');
  const [activeSheet, setActiveSheet] = useState(null);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState(null);
  const [analysisSubTab, setAnalysisSubTab] = useState('placement');

  const [companySearch, setCompanySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  const [radarSearch, setRadarSearch] = useState('');
  const [radarStatus, setRadarStatus] = useState('all');

  const [boardSearch, setBoardSearch] = useState('');
  const [boardClass, setBoardClass] = useState('all');

  const [probSearch, setProbSearch] = useState('');
  const [probDiff, setProbDiff] = useState('all');
  const [probTopic, setProbTopic] = useState('all');

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  const [togglingId, setTogglingId] = useState(null);
  const [syncingLc, setSyncingLc] = useState(false);
  const [toast, setToast] = useState(null);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadTracker = useCallback(async () => {
    try {
      const res = await client.get('/placement-prep');
      setData(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load placement preparation tracker.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTracker();
  }, [loadTracker]);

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

  const handleSyncLeetCode = async () => {
    setSyncingLc(true);
    try {
      const res = await client.post('/placement-prep/sync-leetcode');
      setData(res.data);
      showToast(res.data.message || 'Synced with LeetCode.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not sync from LeetCode.', 'error');
    } finally {
      setSyncingLc(false);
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

    if (activeSheet.kind === 'dsa') {
      for (const sec of data.dsaSections || []) {
        const topic = sec.topics?.find((t) => t.id === activeSheet.id);
        if (topic) {
          return {
            backLabel: 'Back to Practice DSA',
            badgeText: topic.short,
            badgeColor: '#16a34a',
            badgeBg: 'rgba(22, 163, 74, 0.12)',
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
      const earnedXp = (lvl.problems || []).reduce((s, p) => (p.solved ? s + p.xp : s), 0);
      const totalXp = (lvl.problems || []).reduce((s, p) => s + p.xp, 0);
      return {
        backLabel: `Back to ${rm.name}`,
        badgeText: `L${lvl.number}`,
        badgeColor: '#16a34a',
        badgeBg: 'rgba(22, 163, 74, 0.12)',
        title: lvl.title,
        subtitle: `${rm.name} · +${lvl.coins} CG Coins on completion`,
        problems: lvl.problems || [],
        solvedCount: lvl.solvedCount,
        totalProblems: lvl.totalProblems,
        progressPct: lvl.progressPct,
        earnedXp,
        totalXp,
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

  const filteredRadar = useMemo(() => {
    const list = data?.analysis?.companyRadar || [];
    return list.filter((c) => {
      if (radarSearch.trim() && !c.name.toLowerCase().includes(radarSearch.toLowerCase())) return false;
      if (radarStatus === 'ready' && !c.ready) return false;
      if (radarStatus === 'not_ready' && c.ready) return false;
      return true;
    });
  }, [data, radarSearch, radarStatus]);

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
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const summary = data?.summary || {
    overallPct: 0,
    companiesPrepared: 0,
    totalCompanies: 12,
    xpEarned: 0,
    problemsCompleted: 0,
    totalProblems: 0,
    uniqueSolvedCount: 0,
    uniqueTotalCount: 0,
    dailyGoalTarget: 3,
    todaySolvedCount: 0,
    currentStreak: 0,
    longestStreak: 0,
    coins: 0,
  };

  const dsaOverview = useMemo(() => {
    const sections = data?.dsaSections || [];
    const allTopics = sections.flatMap((s) => s.topics || []);
    const masteredTopics = allTopics.filter((t) => t.completed).length;
    const pct = summary.uniqueTotalCount > 0 ? Math.round((summary.uniqueSolvedCount / summary.uniqueTotalCount) * 100) : 0;
    return {
      pct,
      masteredTopics,
      totalTopics: allTopics.length,
    };
  }, [data, summary]);

  const selectedRoadmap = useMemo(() => {
    if (!selectedRoadmapId || !data?.roadmaps) return null;
    return data.roadmaps.find((r) => r.id === selectedRoadmapId) || null;
  }, [data, selectedRoadmapId]);

  const showSidebar = !activeSheet && ['problems', 'dsa', 'companies', 'roadmaps'].includes(activeTab);

  if (loading) {
    return (
      <div className="prep-page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 90 }}>
        <RefreshCw size={32} style={{ color: '#16a34a' }} className="spin" />
      </div>
    );
  }

  return (
    <div className="prep-page">
      {toast && (
        <div
          className="prep-toast"
          style={{ background: toast.type === 'error' ? '#ef4444' : '#16a34a' }}
        >
          {toast.type === 'error' ? <Info size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Top Navigation Pill Bar */}
      <div className="prep-topbar">
        <div className="prep-tabs">
          {TABS.map((tab) => {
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

        <div>
          {data?.leetcodeHandle ? (
            <button
              type="button"
              onClick={handleSyncLeetCode}
              disabled={syncingLc}
              className="prep-sync-btn"
            >
              <RefreshCw size={14} className={syncingLc ? 'spin' : ''} />
              <span>{syncingLc ? 'Syncing LeetCode...' : `Sync LeetCode (@${data.leetcodeHandle})`}</span>
            </button>
          ) : (
            <Link to="/platforms" className="prep-sync-btn warn">
              <ExternalLink size={14} />
              <span>Link LeetCode Handle</span>
            </Link>
          )}
        </div>
      </div>

      {/* Main Content + Right Sidebar Layout */}
      <div className={`prep-layout ${showSidebar ? '' : 'full'}`}>
        <div className="prep-main">
          {resolvedSheet ? (
            /* SHARED INTERACTIVE PROBLEM SHEET VIEW */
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
                    color: '#16a34a',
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
                      <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>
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
                    {sheetTopics.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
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
                              <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>
                                #{idx + 1}
                              </span>
                              <a
                                href={p.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  fontSize: 14,
                                  fontWeight: 700,
                                  color: p.solved ? '#16a34a' : 'var(--color-text)',
                                  textDecoration: 'none',
                                }}
                              >
                                {p.title}
                              </a>
                            </div>
                            <div className="prep-badge-row" style={{ marginTop: 5 }}>
                              <span
                                className="prep-badge"
                                style={{ backgroundColor: dStyle.bg, color: dStyle.color, border: `1px solid ${dStyle.border}` }}
                              >
                                {p.difficulty}
                              </span>
                              <span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                                {p.topic}
                              </span>
                              <span style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>
                                +{p.xp} XP
                              </span>
                              {p.solved && p.solvedDate && (
                                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                                  · Solved {p.solvedDate}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="prep-actions-row">
                          <button
                            type="button"
                            onClick={() => handleToggleProblem(p)}
                            disabled={isBusy}
                            className={`prep-btn-secondary ${p.solved ? 'solved' : ''}`}
                            style={{ padding: '7px 12px', fontSize: 12 }}
                          >
                            {isBusy ? 'Saving...' : p.solved ? 'Solved ✓' : 'Mark Solved'}
                          </button>
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="prep-btn-primary"
                            style={{ padding: '7px 13px', fontSize: 12 }}
                          >
                            <span>Solve on LeetCode</span>
                            <ExternalLink size={13} />
                          </a>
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
                          <span>Problem of the Day · Today&apos;s Spotlight</span>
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
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Star size={14} /> +{data.problemOfTheDay.xp} XP Reward
                          </span>
                        </div>
                      </div>

                      <div className="prep-actions-row">
                        <button
                          type="button"
                          onClick={() => handleToggleProblem(data.problemOfTheDay)}
                          disabled={togglingId === data.problemOfTheDay.id}
                          className={`prep-btn-secondary ${data.problemOfTheDay.solved ? 'solved' : ''}`}
                        >
                          {data.problemOfTheDay.solved ? 'Completed ✓' : 'Mark Solved'}
                        </button>
                        <a
                          href={data.problemOfTheDay.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="prep-btn-primary"
                        >
                          <span>Solve on LeetCode</span>
                          <ExternalLink size={15} />
                        </a>
                      </div>
                    </div>
                  )}

                  <div>
                    <div style={{ marginBottom: 14 }}>
                      <h2 className="prep-title-lg">Practice By Language</h2>
                      <p className="prep-subtitle">
                        {(data?.languageTracks || []).length} Languages · Build core coding fluency with real LeetCode tracks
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
                              <span style={{ fontSize: 13, fontWeight: 800, color: '#16a34a' }}>{lang.progressPct}%</span>
                            </div>

                            <div className="prep-badge-row" style={{ marginTop: 14 }}>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                                Easy {lang.easyCount}
                              </span>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                                Med {lang.medCount}
                              </span>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                                Hard {lang.hardCount}
                              </span>
                            </div>

                            <div className="prep-progress-wrap">
                              <div className="prep-progress-meta">
                                <span>{lang.solvedCount} / {lang.totalProblems} Problems Solved</span>
                                <span style={{ fontWeight: 700, color: '#16a34a' }}>{lang.totalXp} XP</span>
                              </div>
                              <div className="prep-progress-track">
                                <div className="prep-progress-fill" style={{ width: `${lang.progressPct}%` }} />
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openSheet({ kind: 'language', id: lang.id })}
                            className="prep-btn-primary prep-btn-full"
                          >
                            Start Learning
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2: PRACTICE DSA */}
              {activeTab === 'dsa' && (
                <>
                  <div className="prep-card">
                    <div style={{ marginBottom: 14 }}>
                      <h2 className="prep-title-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Sparkles size={20} style={{ color: '#16a34a' }} />
                        <span>Your DSA Learning Progress</span>
                      </h2>
                      <p className="prep-subtitle">
                        Master Data Structures &amp; Algorithms topic by topic with curated LeetCode sheets.
                      </p>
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
                        <div className="prep-icon-box" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a', border: 'none' }}>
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
                        <div className="prep-icon-box" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a', border: 'none' }}>
                          <CheckCircle2 size={20} />
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Problems Solved</div>
                          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--color-text)' }}>
                            {summary.uniqueSolvedCount} / {summary.uniqueTotalCount}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {(data?.dsaSections || []).map((section) => (
                    <div key={section.section}>
                      <div style={{ marginBottom: 12 }}>
                        <h3 className="prep-title-md">{section.section}</h3>
                        <p className="prep-subtitle">
                          {section.topicCount} DSA Topics · {section.totalProblems} problems · {section.progressPct}% complete
                        </p>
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
                                <div className="prep-icon-box" style={{ width: 40, height: 40, backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a', borderColor: 'rgba(22,163,74,0.25)' }}>
                                  {topic.short}
                                </div>
                              </div>

                              <div className="prep-badge-row">
                                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                                  Easy {topic.easyCount}
                                </span>
                                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                                  Med {topic.medCount}
                                </span>
                                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                                  Hard {topic.hardCount}
                                </span>
                              </div>

                              <div className="prep-progress-wrap">
                                <div className="prep-progress-meta">
                                  <span>Progress</span>
                                  <span style={{ fontWeight: 700, color: '#16a34a' }}>{topic.progressPct}%</span>
                                </div>
                                <div className="prep-progress-track">
                                  <div className="prep-progress-fill" style={{ width: `${topic.progressPct}%` }} />
                                </div>
                                <div className="prep-progress-meta" style={{ marginTop: 8, marginBottom: 0 }}>
                                  <span>{topic.solvedCount}/{topic.totalProblems} Problems Solved</span>
                                  <span style={{ fontWeight: 700, color: '#16a34a' }}>{topic.totalXp} XP</span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openSheet({ kind: 'dsa', id: topic.id })}
                              className="prep-btn-primary prep-btn-full"
                            >
                              Start Learning
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {/* TAB 3: COMPANIES */}
              {activeTab === 'companies' && (
                <>
                  <div className="prep-card">
                    <div style={{ marginBottom: 14 }}>
                      <h2 className="prep-title-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Sparkles size={20} style={{ color: '#16a34a' }} />
                        <span>Your Companies Learning Progress</span>
                      </h2>
                      <p className="prep-subtitle">
                        Keep learning, keep growing. Practice real LeetCode interview problems asked by top recruiters.
                      </p>
                    </div>

                    <div className="prep-grid-4">
                      <div className="prep-stat-tile">
                        <CircularRing pct={summary.overallPct} size={52} stroke={5} />
                        <div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Overall Progress</div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.overallPct}%</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <BookOpen size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.companiesPrepared} / {summary.totalCompanies}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Companies Prepared</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <Star size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.xpEarned}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>XP Earned</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <CheckCircle2 size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.problemsCompleted} / {summary.totalProblems}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Problems Completed</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="prep-filter-bar">
                    <div className="prep-input-wrap">
                      <Search size={15} className="prep-input-icon" />
                      <input
                        type="text"
                        value={companySearch}
                        onChange={(e) => setCompanySearch(e.target.value)}
                        placeholder="Search companies..."
                        className="prep-input with-icon"
                      />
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
                            <div className="prep-icon-box" style={{ backgroundColor: c.bgTint, color: c.color }}>
                              {c.short}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <h3 className="prep-title-md">{c.name}</h3>
                              <p className="prep-subtitle">{c.track}</p>
                            </div>
                          </div>

                          <div className="prep-badge-row" style={{ marginTop: 14 }}>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                              Easy {c.easyCount}
                            </span>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                              Med {c.medCount}
                            </span>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                              Hard {c.hardCount}
                            </span>
                          </div>

                          <div className="prep-progress-wrap">
                            <div className="prep-progress-meta">
                              <span>Your Progress</span>
                              <span style={{ fontWeight: 700, color: '#16a34a' }}>{c.progressPct}%</span>
                            </div>
                            <div className="prep-progress-track">
                              <div className="prep-progress-fill" style={{ width: `${c.progressPct}%` }} />
                            </div>
                            <p className="prep-subtitle" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: c.solvedCount > 0 ? '#16a34a' : 'var(--border-strong)' }} />
                              <span>{c.solvedCount} / {c.totalProblems} Problems Solved</span>
                            </p>
                          </div>
                        </div>

                        <div className="prep-card-footer">
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Star size={14} /> {c.totalXp} XP
                          </span>
                          <button
                            type="button"
                            onClick={() => openSheet({ kind: 'company', id: c.id })}
                            className="prep-btn-primary"
                            style={{ padding: '8px 14px', fontSize: 12 }}
                          >
                            Select Company
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TAB 4: ROADMAPS */}
              {activeTab === 'roadmaps' && (
                <>
                  {!selectedRoadmap ? (
                    <>
                      <div className="prep-card">
                        <h2 className="prep-title-lg">Start Your Journey</h2>
                        <p className="prep-subtitle">
                          Choose a structured multi-level placement roadmap tailored to your goal and unlock CG Coins level by level.
                        </p>
                      </div>

                      <div className="prep-grid-3">
                        {(data?.roadmaps || []).map((rm) => (
                          <div key={rm.id} className="prep-card">
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                                <span className="prep-badge" style={{ backgroundColor: 'rgba(22,163,74,0.13)', color: '#16a34a' }}>
                                  {rm.statusTag}
                                </span>
                                <span style={{ fontSize: 12, fontWeight: 800, color: '#d97706', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <Coins size={14} /> +{rm.coinsReward} CG Coins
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

                            <button
                              type="button"
                              onClick={() => setSelectedRoadmapId(rm.id)}
                              className="prep-btn-primary prep-btn-full"
                            >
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
                            color: '#16a34a',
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
                              <div style={{ fontSize: 14, fontWeight: 800, color: '#16a34a' }}>
                                {selectedRoadmap.completedLevels} / {selectedRoadmap.totalLevels} Levels Completed
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: '#d97706' }}>
                                Earned {selectedRoadmap.earnedCoins} / {selectedRoadmap.coinsReward} CG Coins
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
                                borderColor: lvl.completed ? 'rgba(22,163,74,0.45)' : 'var(--border)',
                              }}
                            >
                              <div style={{ flex: 1, minWidth: 240 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <h3 className="prep-title-md">{lvl.title}</h3>
                                  {lvl.completed && (
                                    <span className="prep-badge" style={{ backgroundColor: 'rgba(22,163,74,0.14)', color: '#16a34a' }}>
                                      Completed ✓
                                    </span>
                                  )}
                                </div>
                                <p className="prep-subtitle">{lvl.description}</p>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', fontSize: 12, color: 'var(--color-text-muted)', marginTop: 10 }}>
                                  <span>{lvl.solvedCount} / {lvl.totalProblems} Problems</span>
                                  <span style={{ fontWeight: 700, color: '#d97706' }}>+{lvl.coins} CG Coins</span>
                                  <span>2 Rewards</span>
                                </div>

                                <div className="prep-progress-wrap" style={{ marginTop: 10 }}>
                                  <div className="prep-progress-meta">
                                    <span>Progress</span>
                                    <span style={{ fontWeight: 700, color: '#16a34a' }}>{lvl.progressPct}%</span>
                                  </div>
                                  <div className="prep-progress-track">
                                    <div className="prep-progress-fill" style={{ width: `${lvl.progressPct}%` }} />
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => openSheet({ kind: 'roadmapLevel', id: selectedRoadmap.id, levelId: lvl.id })}
                                className="prep-btn-primary"
                              >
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

              {/* TAB 5: ANALYSIS */}
              {activeTab === 'analysis' && data?.analysis && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <h2 className="prep-title-lg">Performance &amp; Placement Analysis</h2>
                      <p className="prep-subtitle">
                        Computed live from your solved LeetCode interview problems, difficulty spread, and department rank.
                      </p>
                    </div>
                    <div className="prep-tabs">
                      <button
                        type="button"
                        onClick={() => setAnalysisSubTab('placement')}
                        className={`prep-tab-btn ${analysisSubTab === 'placement' ? 'active' : ''}`}
                      >
                        Placement Analysis
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnalysisSubTab('coding')}
                        className={`prep-tab-btn ${analysisSubTab === 'coding' ? 'active' : ''}`}
                      >
                        Coding Analysis
                      </button>
                    </div>
                  </div>

                  {analysisSubTab === 'placement' ? (
                    <>
                      <div className="prep-hirescore">
                        <div className="prep-hirescore-top">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                            <CircularRing
                              pct={data.analysis.hireScore}
                              size={90}
                              stroke={8}
                              trackColor="rgba(255,255,255,0.22)"
                              strokeColor="#ffffff"
                              textColor="#ffffff"
                              subtext="/ 100"
                            />
                            <div>
                              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.9 }}>
                                YOUR HIRESCORE ({data.analysis.hireScore} / 100)
                              </div>
                              <div style={{ display: 'inline-flex', marginTop: 8, padding: '4px 12px', borderRadius: 999, background: 'rgba(255,255,255,0.18)', fontSize: 12, fontWeight: 700 }}>
                                {data.analysis.hireScore >= data.analysis.readyThreshold
                                  ? 'Placement Ready ✓'
                                  : `Not Placement Ready - Need +${data.analysis.needPoints} pts`}
                              </div>
                              <div style={{ fontSize: 12, marginTop: 8, opacity: 0.9 }}>
                                Sri Shakthi Institute of Engineering and Technology · Rank #{data.analysis.rank} / {data.analysis.totalStudents}
                              </div>
                            </div>
                          </div>

                          <div className="prep-tier-grid">
                            {[
                              { label: 'FAANG', score: data.analysis.categoryScores?.faang || 0 },
                              { label: 'Product', score: data.analysis.categoryScores?.product || 0 },
                              { label: 'Service', score: data.analysis.categoryScores?.service || 0 },
                            ].map((tier) => (
                              <div key={tier.label} className="prep-tier-box">
                                <div style={{ fontSize: 11, textTransform: 'uppercase', opacity: 0.85 }}>{tier.label}</div>
                                <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{tier.score}%</div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div style={{ marginTop: 22 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 6, opacity: 0.9 }}>
                            <span>Current HireScore: {data.analysis.hireScore}%</span>
                            <span>Ready Threshold: {data.analysis.readyThreshold}%</span>
                          </div>
                          <div style={{ height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${data.analysis.hireScore}%`, borderRadius: 999, background: '#ffffff' }} />
                          </div>
                        </div>
                      </div>

                      <div className="prep-card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                          <h3 className="prep-title-md" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Target size={18} style={{ color: '#16a34a' }} />
                            <span>Today&apos;s Mission ({summary.todaySolvedCount} / {summary.dailyGoalTarget} Daily Goal)</span>
                          </h3>
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a' }}>Recommended Unsolved Problems</span>
                        </div>

                        {data.analysis.todayMission?.length === 0 ? (
                          <p style={{ fontSize: 13, color: '#16a34a', margin: 0 }}>
                            Amazing! You solved every problem in our sheet catalog!
                          </p>
                        ) : (
                          <div className="prep-grid-3">
                            {data.analysis.todayMission.map((m) => (
                              <div key={m.id} className="prep-stat-tile" style={{ flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between' }}>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                    <span
                                      className="prep-badge"
                                      style={{
                                        backgroundColor: (DIFF_STYLE[m.difficulty] || DIFF_STYLE.Easy).bg,
                                        color: (DIFF_STYLE[m.difficulty] || DIFF_STYLE.Easy).color,
                                        border: `1px solid ${(DIFF_STYLE[m.difficulty] || DIFF_STYLE.Easy).border}`,
                                      }}
                                    >
                                      {m.difficulty}
                                    </span>
                                    <span style={{ fontSize: 12, fontWeight: 800, color: '#16a34a' }}>+{m.xp} XP</span>
                                  </div>
                                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>{m.title}</div>
                                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{m.topic}</div>
                                </div>
                                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleProblem(m)}
                                    className="prep-btn-secondary"
                                    style={{ flex: 1, padding: '7px 10px', fontSize: 12 }}
                                  >
                                    Mark Done
                                  </button>
                                  <a
                                    href={m.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="prep-btn-primary"
                                    style={{ flex: 1, padding: '7px 10px', fontSize: 12 }}
                                  >
                                    <span>Solve</span>
                                    <ExternalLink size={12} />
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="prep-card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                          <div>
                            <h3 className="prep-title-md">Company Readiness Radar</h3>
                            <p className="prep-subtitle">Reach 75%+ sheet completion to mark Ready for a company&apos;s coding rounds.</p>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <input
                              type="text"
                              value={radarSearch}
                              onChange={(e) => setRadarSearch(e.target.value)}
                              placeholder="Filter company..."
                              className="prep-input"
                              style={{ width: 170, padding: '7px 11px' }}
                            />
                            {['all', 'ready', 'not_ready'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setRadarStatus(st)}
                                className="prep-btn-secondary"
                                style={{
                                  padding: '7px 12px',
                                  fontSize: 12,
                                  backgroundColor: radarStatus === st ? '#16a34a' : 'var(--bg-input)',
                                  color: radarStatus === st ? '#ffffff' : 'var(--color-text-muted)',
                                  borderColor: radarStatus === st ? '#16a34a' : 'var(--border)',
                                }}
                              >
                                {st === 'all' ? 'All' : st === 'ready' ? 'Ready' : 'Not Ready'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="prep-grid-3">
                          {filteredRadar.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('companies');
                                openSheet({ kind: 'company', id: c.id });
                              }}
                              className="prep-stat-tile"
                              style={{
                                flexDirection: 'column',
                                alignItems: 'stretch',
                                cursor: 'pointer',
                                textAlign: 'left',
                                borderColor: c.ready ? 'rgba(22,163,74,0.45)' : 'var(--border)',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <div className="prep-icon-box" style={{ width: 38, height: 38, fontSize: 12, backgroundColor: c.bgTint, color: c.color }}>
                                    {c.short}
                                  </div>
                                  <div>
                                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>{c.name}</div>
                                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Solved {c.solvedCount} / {c.totalProblems}</div>
                                  </div>
                                </div>
                                <span
                                  className="prep-badge"
                                  style={{
                                    backgroundColor: c.ready ? 'rgba(22,163,74,0.14)' : 'rgba(239,68,68,0.12)',
                                    color: c.ready ? '#16a34a' : '#ef4444',
                                  }}
                                >
                                  {c.ready ? 'Ready ✓' : 'Not Ready'}
                                </span>
                              </div>
                              <div className="prep-progress-track" style={{ height: 6 }}>
                                <div
                                  className="prep-progress-fill"
                                  style={{ width: `${c.pct}%`, backgroundColor: c.ready ? '#16a34a' : '#d97706' }}
                                />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                                <strong style={{ color: 'var(--color-text)' }}>{c.pct}% Score</strong>
                                <span style={{ color: 'var(--color-text-muted)' }}>
                                  {c.ready ? 'Target met' : `Need +${c.needPct}% to reach Ready`}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="prep-grid-4">
                        <div className="prep-card">
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Problems Solved</div>
                          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
                            {data.analysis.codingAnalysis.uniqueSolvedCount}{' '}
                            <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>
                              / {data.analysis.codingAnalysis.uniqueTotalCount}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: '#16a34a', marginTop: 6 }}>
                            {data.analysis.codingAnalysis.leetcodeSolvedExternal > 0
                              ? `+ ${data.analysis.codingAnalysis.leetcodeSolvedExternal} synced LeetCode profile`
                              : 'Unique sheets solved'}
                          </div>
                        </div>

                        <div className="prep-card">
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Difficulty Split</div>
                          <div className="prep-badge-row" style={{ marginTop: 8 }}>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                              E {data.analysis.codingAnalysis.easySolved}
                            </span>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                              M {data.analysis.codingAnalysis.medSolved}
                            </span>
                            <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                              H {data.analysis.codingAnalysis.hardSolved}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 8 }}>
                            Catalog: {data.analysis.codingAnalysis.easyTotal}E / {data.analysis.codingAnalysis.medTotal}M / {data.analysis.codingAnalysis.hardTotal}H
                          </div>
                        </div>

                        <div className="prep-card">
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Rank Percentile</div>
                          <div style={{ fontSize: 24, fontWeight: 800, color: '#16a34a', marginTop: 4 }}>
                            Top {Math.max(1, 100 - data.analysis.rankPercentile)}%
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                            Rank #{data.analysis.rank} of {data.analysis.totalStudents} CSE students
                          </div>
                        </div>

                        <div className="prep-card">
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Consistency Score</div>
                          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
                            {data.analysis.codingAnalysis.consistencyScore}%
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                            Current streak: {summary.currentStreak} day(s)
                          </div>
                        </div>
                      </div>

                      <div className="prep-analysis-split">
                        <div className="prep-card">
                          <h3 className="prep-title-md" style={{ marginBottom: 18 }}>Difficulty Distribution</h3>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 18, margin: 'auto 0' }}>
                            <DifficultyDonut
                              easySolved={data.analysis.codingAnalysis.easySolved}
                              medSolved={data.analysis.codingAnalysis.medSolved}
                              hardSolved={data.analysis.codingAnalysis.hardSolved}
                            />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 140 }}>
                              {[
                                { label: 'Easy', val: data.analysis.codingAnalysis.easySolved, tot: data.analysis.codingAnalysis.easyTotal, color: '#10b981' },
                                { label: 'Medium', val: data.analysis.codingAnalysis.medSolved, tot: data.analysis.codingAnalysis.medTotal, color: '#f59e0b' },
                                { label: 'Hard', val: data.analysis.codingAnalysis.hardSolved, tot: data.analysis.codingAnalysis.hardTotal, color: '#ef4444' },
                              ].map((d) => (
                                <div key={d.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--color-text)' }}>
                                    <span style={{ width: 10, height: 10, borderRadius: 99, backgroundColor: d.color }} />
                                    {d.label}
                                  </span>
                                  <span style={{ color: 'var(--color-text-muted)' }}>
                                    <strong style={{ color: 'var(--color-text)' }}>{d.val}</strong> / {d.tot}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="prep-card">
                          <h3 className="prep-title-md" style={{ marginBottom: 14 }}>Skills Breakdown &amp; Performance Radar</h3>
                          <div className="prep-radar-split">
                            <SkillsRadarSvg skills={data.analysis.codingAnalysis.skillsBreakdown} />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                              {data.analysis.codingAnalysis.skillsBreakdown.map((sk) => {
                                const tb = TIER_BADGE[sk.tier] || TIER_BADGE['NOT STARTED'];
                                return (
                                  <div key={sk.name}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                                      <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{sk.name}</span>
                                      <span className="prep-badge" style={{ backgroundColor: tb.bg, color: tb.color, fontSize: 10 }}>
                                        {sk.tier}
                                      </span>
                                    </div>
                                    <div className="prep-progress-track">
                                      <div className="prep-progress-fill" style={{ width: `${sk.pct}%` }} />
                                    </div>
                                    <div style={{ fontSize: 11, textAlign: 'right', color: 'var(--color-text-muted)', marginTop: 3 }}>
                                      {sk.solved} / {sk.total} ({sk.pct}%)
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="prep-grid-2">
                        <div className="prep-card" style={{ borderColor: 'rgba(16,185,129,0.35)' }}>
                          <h4 className="prep-title-md" style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                            <TrendingUp size={17} />
                            <span>Strengths &amp; Positives</span>
                          </h4>
                          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--color-text)' }}>
                            {data.analysis.codingAnalysis.positives.map((p, i) => (
                              <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                <CheckCircle2 size={15} style={{ color: '#10b981', flexShrink: 0, marginTop: 2 }} />
                                <span>{p}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="prep-card" style={{ borderColor: 'rgba(245,158,11,0.35)' }}>
                          <h4 className="prep-title-md" style={{ color: '#d97706', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                            <AlertCircle size={17} />
                            <span>Actionable Improvements</span>
                          </h4>
                          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--color-text)' }}>
                            {(data.analysis.codingAnalysis.improvements.length > 0
                              ? data.analysis.codingAnalysis.improvements
                              : ['Great momentum — keep solving Medium & Hard problems from FAANG sheets!']
                            ).map((imp, i) => (
                              <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                                <Circle size={13} style={{ color: '#d97706', flexShrink: 0, marginTop: 4 }} />
                                <span>{imp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* TAB 6: BOARD */}
              {activeTab === 'board' && (
                <>
                  <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                    <div>
                      <h2 className="prep-title-lg" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Trophy size={20} style={{ color: '#16a34a' }} />
                        <span>Department Placement Prep Board</span>
                      </h2>
                      <p className="prep-subtitle">
                        Live department standings ranked by Placement Prep XP earned, solved LeetCode problems, and coding consistency.
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={boardSearch}
                        onChange={(e) => setBoardSearch(e.target.value)}
                        placeholder="Search student or roll no..."
                        className="prep-input"
                        style={{ width: 210 }}
                      />
                      <select value={boardClass} onChange={(e) => setBoardClass(e.target.value)} className="prep-select" style={{ width: 130 }}>
                        <option value="all">All Classes</option>
                        {['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'].map((cls) => (
                          <option key={cls} value={cls}>{cls}</option>
                        ))}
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
                          <th>Problems Solved</th>
                          <th>XP Earned</th>
                          <th>Active Days</th>
                          <th>CG Coins</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBoard.map((row) => {
                          const isMe = row.user_id === user?.id;
                          return (
                            <tr key={row.user_id} className={isMe ? 'is-me' : ''}>
                              <td style={{ fontWeight: 800, color: row.rank <= 3 ? '#16a34a' : 'var(--color-text)' }}>
                                #{row.rank}
                              </td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <span style={{ fontWeight: 700 }}>{row.name}</span>
                                  {isMe && (
                                    <span className="prep-badge" style={{ backgroundColor: '#16a34a', color: '#ffffff', fontSize: 10 }}>
                                      YOU
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                                  {row.roll_no} · {row.reg_no}
                                </div>
                              </td>
                              <td>
                                <span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                                  {row.class}
                                </span>
                              </td>
                              <td style={{ fontWeight: 700 }}>{row.problemsSolved}</td>
                              <td style={{ fontWeight: 800, color: '#16a34a' }}>{row.xpEarned} XP</td>
                              <td style={{ color: 'var(--color-text-muted)' }}>{row.activeDays}d</td>
                              <td style={{ fontWeight: 700, color: '#d97706' }}>{row.coins}</td>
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
            {/* Activity Calendar */}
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
                  if (cell.count > 0) {
                    bg = cell.count >= 3 ? '#15803d' : '#16a34a';
                    color = '#ffffff';
                  } else if (cell.isToday) {
                    bg = '#16a34a';
                    color = '#ffffff';
                  }
                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.dateStr}: ${cell.count} problem(s)`}
                      className="prep-cal-cell"
                      style={{
                        backgroundColor: bg,
                        color,
                        outline: cell.isToday ? '2px solid rgba(22,163,74,0.35)' : undefined,
                      }}
                    >
                      {cell.day}
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 10, fontSize: 10, color: 'var(--color-text-muted)' }}>
                <span>Less</span>
                <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: 'var(--bg-hover)' }} />
                <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: 'rgba(22,163,74,0.35)' }} />
                <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: '#16a34a' }} />
                <span>More</span>
              </div>
            </div>

            {/* Daily Goal */}
            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)' }}>Daily Goal</span>
                <button
                  type="button"
                  onClick={() => setShowGoalModal(true)}
                  style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  View
                </button>
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '0 0 10px' }}>
                Solve {summary.dailyGoalTarget} problems today.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="prep-progress-track" style={{ flex: 1 }}>
                  <div
                    className="prep-progress-fill"
                    style={{ width: `${Math.min(100, Math.round((summary.todaySolvedCount / Math.max(1, summary.dailyGoalTarget)) * 100))}%` }}
                  />
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text)' }}>
                  {summary.todaySolvedCount} / {summary.dailyGoalTarget}
                </span>
              </div>
            </div>

            {/* Streak Heatmap */}
            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 800, color: 'var(--color-text)', marginBottom: 10 }}>
                <Flame size={15} style={{ color: '#16a34a' }} />
                <span>Streak Heatmap</span>
              </div>
              <div className="prep-heat-grid">
                {(data?.streakHeatmap || []).map((cell) => (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} solved`}
                    className="prep-heat-cell"
                    style={{
                      backgroundColor:
                        cell.count >= 3
                          ? '#15803d'
                          : cell.count > 0
                          ? '#16a34a'
                          : 'var(--bg-hover)',
                      border: cell.isToday ? '1.5px solid #16a34a' : '1px solid transparent',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* 3 Mini Stat Boxes */}
            <div className="prep-mini-stats">
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>{summary.currentStreak}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Current Streak</div>
              </div>
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>{summary.longestStreak}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Longest Streak</div>
              </div>
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>{summary.uniqueSolvedCount}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Problems Solved</div>
              </div>
            </div>

            {/* Coins Wallet */}
            <div className="prep-card-compact">
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)', marginBottom: 10 }}>Coins Wallet</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 34, height: 34, borderRadius: 99, backgroundColor: 'rgba(245,158,11,0.16)', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Coins size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1, color: 'var(--color-text)' }}>{summary.coins}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>CG Coins</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWalletModal(true)}
                  className="prep-btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  Redeem
                </button>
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
              <button type="button" onClick={() => setShowGoalModal(false)} className="prep-btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>
                Close
              </button>
            </div>
            <p className="prep-subtitle" style={{ marginBottom: 14 }}>
              You have completed <strong>{summary.todaySolvedCount}</strong> of <strong>{summary.dailyGoalTarget}</strong> problems today.
              Pick any recommended problem below to solve on LeetCode:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(data?.analysis?.todayMission || []).map((m) => (
                <a
                  key={m.id}
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="prep-stat-tile"
                  style={{ justifyContent: 'space-between', textDecoration: 'none' }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>{m.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{m.topic} · {m.difficulty}</div>
                  </div>
                  <ExternalLink size={14} style={{ color: '#16a34a' }} />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Coins Wallet Modal */}
      {showWalletModal && (
        <div className="prep-modal-backdrop" onClick={() => setShowWalletModal(false)}>
          <div className="prep-modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 className="prep-title-md">CG Coins Wallet</h3>
              <button type="button" onClick={() => setShowWalletModal(false)} className="prep-btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }}>
                Close
              </button>
            </div>
            <div className="prep-stat-tile" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Available Balance</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#d97706' }}>{summary.coins} CG Coins</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Total XP</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: '#16a34a' }}>{summary.xpEarned} XP</div>
              </div>
            </div>
            <p className="prep-subtitle">
              You earn <strong>1 CG Coin per 10 XP</strong> solved across LeetCode company sheets, DSA topics, Language tracks, and Roadmaps. Keep completing roadmap levels to boost your department Board rank!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
