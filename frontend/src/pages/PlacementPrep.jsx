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

function CircularRing({ pct = 0, size = 84, stroke = 8, trackColor = 'rgba(148,163,184,0.2)', strokeColor = '#16a34a', textColor = 'var(--color-text)', subtext }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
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
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-bold leading-none" style={{ fontSize: size * 0.22, color: textColor }}>
          {clamped}%
        </span>
        {subtext && (
          <span className="text-[10px] mt-0.5 opacity-80" style={{ color: textColor }}>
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
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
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
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold" style={{ color: 'var(--color-text)' }}>{total}</span>
        <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--color-text-muted)' }}>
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
  const maxR = 78;

  const angleFor = (idx) => (Math.PI * 2 * idx) / count - Math.PI / 2;
  const pointAt = (idx, ratio) => {
    const a = angleFor(idx);
    return [cx + Math.cos(a) * maxR * ratio, cy + Math.sin(a) * maxR * ratio];
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = skills.map((s, i) => pointAt(i, Math.max(0.08, (s.pct || 0) / 100)));
  const polyPoints = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 260 245" className="w-full max-w-[260px] mx-auto">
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
          <polygon
            points={polyPoints}
            fill="rgba(22, 163, 74, 0.22)"
            stroke="#16a34a"
            strokeWidth="2"
          />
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

  // Navigation & Sheet selection
  const [activeTab, setActiveTab] = useState('problems');
  const [activeSheet, setActiveSheet] = useState(null); // { kind: 'company'|'language'|'dsa'|'roadmapLevel', id, levelId? }
  const [selectedRoadmapId, setSelectedRoadmapId] = useState(null);
  const [analysisSubTab, setAnalysisSubTab] = useState('placement'); // 'placement' | 'coding'

  // Company grid filters
  const [companySearch, setCompanySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  // Analysis Company Radar filters
  const [radarSearch, setRadarSearch] = useState('');
  const [radarStatus, setRadarStatus] = useState('all');

  // Board filters
  const [boardSearch, setBoardSearch] = useState('');
  const [boardClass, setBoardClass] = useState('all');

  // Problem Sheet filters
  const [probSearch, setProbSearch] = useState('');
  const [probDiff, setProbDiff] = useState('all');
  const [probTopic, setProbTopic] = useState('all');

  // Calendar month navigation
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());

  // Interaction state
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

  // Resolve live hydrated sheet details from `data`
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
    const totalXpEarned = allTopics.reduce((s, t) => s + (t.earnedXp || 0), 0);
    const pct = summary.uniqueTotalCount > 0 ? Math.round((summary.uniqueSolvedCount / summary.uniqueTotalCount) * 100) : 0;
    return {
      pct,
      masteredTopics,
      totalTopics: allTopics.length,
      totalXpEarned,
    };
  }, [data, summary]);

  const selectedRoadmap = useMemo(() => {
    if (!selectedRoadmapId || !data?.roadmaps) return null;
    return data.roadmaps.find((r) => r.id === selectedRoadmapId) || null;
  }, [data, selectedRoadmapId]);

  const showSidebar = !activeSheet && ['problems', 'dsa', 'companies', 'roadmaps'].includes(activeTab);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-center py-24">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2" style={{ borderColor: '#16a34a' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 border"
          style={{
            backgroundColor: toast.type === 'error' ? '#ef4444' : '#16a34a',
            color: '#ffffff',
            borderColor: 'transparent',
          }}
        >
          {toast.type === 'error' ? <Info className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Top Page Header + Sub-Navigation Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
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
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                style={{
                  backgroundColor: isActive ? '#16a34a' : 'transparent',
                  color: isActive ? '#ffffff' : 'var(--color-text-muted)',
                }}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.leetcodeHandle ? (
            <button
              type="button"
              onClick={handleSyncLeetCode}
              disabled={syncingLc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--bg-card)', color: '#16a34a', borderColor: 'rgba(22,163,74,0.35)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingLc ? 'animate-spin' : ''}`} />
              {syncingLc ? 'Syncing LeetCode...' : `Sync LeetCode (@${data.leetcodeHandle})`}
            </button>
          ) : (
            <Link
              to="/platforms"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all"
              style={{ backgroundColor: 'var(--bg-card)', color: '#d97706', borderColor: 'rgba(245,158,11,0.35)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Link LeetCode Handle
            </Link>
          )}
        </div>
      </div>

      {/* Main Content + Persistent Right Sidebar */}
      <div className={`grid grid-cols-1 ${showSidebar ? 'xl:grid-cols-12' : ''} gap-6 items-start`}>
        <div className={showSidebar ? 'xl:col-span-9 space-y-6' : 'space-y-6'}>
          {/* ==============================================================
              SHARED INTERACTIVE PROBLEM SHEET VIEW (Languages, DSA, Companies, Roadmap Levels)
             ============================================================== */}
          {resolvedSheet ? (
            <div className="space-y-5">
              <div className="rounded-2xl p-6 border shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  onClick={() => setActiveSheet(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold mb-4 hover:underline cursor-pointer"
                  style={{ color: '#16a34a' }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {resolvedSheet.backLabel}
                </button>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-lg border shrink-0"
                      style={{ backgroundColor: resolvedSheet.badgeBg, color: resolvedSheet.badgeColor, borderColor: 'var(--border)' }}
                    >
                      {resolvedSheet.badgeText}
                    </div>
                    <div>
                      <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
                        {resolvedSheet.title}
                      </h1>
                      <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                        {resolvedSheet.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-lg font-bold" style={{ color: '#16a34a' }}>
                        {resolvedSheet.solvedCount} / {resolvedSheet.totalProblems} Solved
                      </p>
                      <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                        {resolvedSheet.earnedXp} / {resolvedSheet.totalXp} XP Earned
                      </p>
                    </div>
                    <CircularRing pct={resolvedSheet.progressPct} size={64} stroke={6} />
                  </div>
                </div>

                {/* Filter Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
                    <input
                      type="text"
                      value={probSearch}
                      onChange={(e) => setProbSearch(e.target.value)}
                      placeholder="Search problem or topic..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                    />
                  </div>
                  <select
                    value={probTopic}
                    onChange={(e) => setProbTopic(e.target.value)}
                    className="px-3 py-2 rounded-xl border text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                  >
                    <option value="all">All Topics ({resolvedSheet.problems.length})</option>
                    {sheetTopics.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <select
                    value={probDiff}
                    onChange={(e) => setProbDiff(e.target.value)}
                    className="px-3 py-2 rounded-xl border text-sm outline-none"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                  >
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              {/* Problems List */}
              <div className="rounded-2xl border overflow-hidden shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                {filteredSheetProblems.length === 0 ? (
                  <div className="p-10 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
                    No problems match your filters.
                  </div>
                ) : (
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {filteredSheetProblems.map((p, idx) => {
                      const dStyle = DIFF_STYLE[p.difficulty] || DIFF_STYLE.Easy;
                      const isBusy = togglingId === p.id;
                      return (
                        <div
                          key={p.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                          style={{ backgroundColor: p.solved ? 'rgba(22, 163, 74, 0.04)' : 'transparent' }}
                        >
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleProblem(p)}
                              disabled={isBusy}
                              title={p.solved ? 'Mark as unsolved' : 'Mark as solved'}
                              className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-50"
                              style={{
                                backgroundColor: p.solved ? '#16a34a' : 'var(--bg-input)',
                                borderColor: p.solved ? '#16a34a' : 'var(--border-strong)',
                                color: '#ffffff',
                              }}
                            >
                              {p.solved && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </button>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-mono" style={{ color: 'var(--color-text-muted)' }}>
                                  #{idx + 1}
                                </span>
                                <a
                                  href={p.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sm font-semibold hover:underline truncate"
                                  style={{ color: p.solved ? '#16a34a' : 'var(--color-text)' }}
                                >
                                  {p.title}
                                </a>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span
                                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md border"
                                  style={{ backgroundColor: dStyle.bg, color: dStyle.color, borderColor: dStyle.border }}
                                >
                                  {p.difficulty}
                                </span>
                                <span
                                  className="text-[11px] font-medium px-2 py-0.5 rounded-md"
                                  style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}
                                >
                                  {p.topic}
                                </span>
                                <span className="text-[11px] font-semibold" style={{ color: '#16a34a' }}>
                                  +{p.xp} XP
                                </span>
                                {p.solved && p.solvedDate && (
                                  <span className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                                    · Solved {p.solvedDate}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 pl-9 sm:pl-0">
                            <button
                              type="button"
                              onClick={() => handleToggleProblem(p)}
                              disabled={isBusy}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50"
                              style={{
                                backgroundColor: p.solved ? 'rgba(22,163,74,0.12)' : 'var(--bg-input)',
                                color: p.solved ? '#16a34a' : 'var(--color-text)',
                                borderColor: p.solved ? 'rgba(22,163,74,0.35)' : 'var(--border)',
                              }}
                            >
                              {isBusy ? 'Saving...' : p.solved ? 'Solved ✓' : 'Mark Solved'}
                            </button>
                            <a
                              href={p.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all"
                              style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                            >
                              Solve on LeetCode
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* ==============================================================
                  TAB 1: PROBLEMS (Problem of the Day + Practice By Language)
                 ============================================================== */}
              {activeTab === 'problems' && (
                <div className="space-y-6">
                  {/* Problem of the Day Banner */}
                  {data?.problemOfTheDay && (
                    <div
                      className="rounded-2xl p-6 border shadow-sm relative overflow-hidden"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'rgba(22, 163, 74, 0.35)',
                      }}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-2">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a' }}>
                            <Sparkles className="w-3.5 h-3.5" />
                            Problem of the Day · Today&apos;s Spotlight
                          </div>
                          <h2 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
                            {data.problemOfTheDay.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="text-xs font-semibold px-2.5 py-0.5 rounded-md border"
                              style={{
                                backgroundColor: (DIFF_STYLE[data.problemOfTheDay.difficulty] || DIFF_STYLE.Medium).bg,
                                color: (DIFF_STYLE[data.problemOfTheDay.difficulty] || DIFF_STYLE.Medium).color,
                                borderColor: (DIFF_STYLE[data.problemOfTheDay.difficulty] || DIFF_STYLE.Medium).border,
                              }}
                            >
                              {data.problemOfTheDay.difficulty}
                            </span>
                            <span className="text-xs font-medium px-2.5 py-0.5 rounded-md" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                              {data.problemOfTheDay.topic}
                            </span>
                            <span className="text-xs font-bold flex items-center gap-1" style={{ color: '#16a34a' }}>
                              <Star className="w-3.5 h-3.5" />
                              +{data.problemOfTheDay.xp} XP Reward
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleProblem(data.problemOfTheDay)}
                            disabled={togglingId === data.problemOfTheDay.id}
                            className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer"
                            style={{
                              backgroundColor: data.problemOfTheDay.solved ? 'rgba(22,163,74,0.12)' : 'var(--bg-input)',
                              color: data.problemOfTheDay.solved ? '#16a34a' : 'var(--color-text)',
                              borderColor: data.problemOfTheDay.solved ? 'rgba(22,163,74,0.35)' : 'var(--border)',
                            }}
                          >
                            {data.problemOfTheDay.solved ? 'Completed ✓' : 'Mark Solved'}
                          </button>
                          <a
                            href={data.problemOfTheDay.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm"
                            style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                          >
                            Solve on LeetCode
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Practice By Language */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                          Practice By Language
                        </h2>
                        <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-muted)' }}>
                          {(data?.languageTracks || []).length} Languages · Build core coding fluency with real LeetCode tracks
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {(data?.languageTracks || []).map((lang) => (
                        <div
                          key={lang.id}
                          className="rounded-2xl p-5 border shadow-sm flex flex-col justify-between transition-all hover:shadow-md"
                          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-base border shrink-0"
                                  style={{ backgroundColor: lang.bgTint, color: lang.color, borderColor: 'var(--border)' }}
                                >
                                  {lang.short}
                                </div>
                                <div>
                                  <h3 className="font-bold text-base" style={{ color: 'var(--color-text)' }}>
                                    {lang.name}
                                  </h3>
                                  <p className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--color-text-muted)' }}>
                                    {lang.description}
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs font-bold shrink-0" style={{ color: '#16a34a' }}>
                                {lang.progressPct}%
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5 mt-4">
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                                Easy {lang.easyCount}
                              </span>
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                                Med {lang.medCount}
                              </span>
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                                Hard {lang.hardCount}
                              </span>
                            </div>

                            <div className="mt-4">
                              <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
                                <span>{lang.solvedCount} / {lang.totalProblems} Problems Solved</span>
                                <span className="font-semibold" style={{ color: '#16a34a' }}>{lang.totalXp} XP</span>
                              </div>
                              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                                <div className="h-full rounded-full transition-all" style={{ width: `${lang.progressPct}%`, backgroundColor: '#16a34a' }} />
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openSheet({ kind: 'language', id: lang.id })}
                            className="mt-4 w-full py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                            style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                          >
                            Start Learning
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ==============================================================
                  TAB 2: PRACTICE DSA (Linear, Non Linear, Algorithmic Techniques)
                 ============================================================== */}
              {activeTab === 'dsa' && (
                <div className="space-y-6">
                  {/* DSA Progress Hero */}
                  <div className="rounded-2xl p-6 border shadow-sm flex flex-col md:flex-row items-center justify-between gap-6" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                    <div className="space-y-3 w-full">
                      <div>
                        <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                          <Sparkles className="w-5 h-5" style={{ color: '#16a34a' }} />
                          Your DSA Learning Progress
                        </h2>
                        <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                          Master Data Structures &amp; Algorithms topic by topic with curated LeetCode sheets.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                        <div className="p-3.5 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <CircularRing pct={dsaOverview.pct} size={56} stroke={6} />
                          <div>
                            <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Overall Mastery</p>
                            <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>{dsaOverview.pct}% Complete</p>
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a' }}>
                            <BookOpen className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Topics Mastered</p>
                            <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                              {dsaOverview.masteredTopics} / {dsaOverview.totalTopics}
                            </p>
                          </div>
                        </div>
                        <div className="p-3.5 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a' }}>
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Problems Solved</p>
                            <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                              {summary.uniqueSolvedCount} / {summary.uniqueTotalCount}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* DSA Topic Sections */}
                  {(data?.dsaSections || []).map((section) => (
                    <div key={section.section} className="space-y-3">
                      <div>
                        <h3 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                          {section.section}
                        </h3>
                        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          {section.topicCount} DSA Topics · {section.totalProblems} problems · {section.progressPct}% complete
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {section.topics.map((topic) => (
                          <div
                            key={topic.id}
                            className="rounded-2xl p-5 border shadow-sm flex flex-col justify-between transition-all hover:shadow-md"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h4 className="font-bold text-base" style={{ color: 'var(--color-text)' }}>
                                    {topic.name}
                                  </h4>
                                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                                    {topic.subTopicCount} sub-topics · {topic.totalProblems} problems
                                  </p>
                                </div>
                                <div
                                  className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base border shrink-0"
                                  style={{ backgroundColor: 'rgba(22,163,74,0.1)', color: '#16a34a', borderColor: 'rgba(22,163,74,0.22)' }}
                                >
                                  {topic.short}
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-1.5 mt-3.5">
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                                  Easy {topic.easyCount}
                                </span>
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                                  Med {topic.medCount}
                                </span>
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                                  Hard {topic.hardCount}
                                </span>
                              </div>

                              <div className="mt-4">
                                <div className="flex items-center justify-between text-xs mb-1">
                                  <span style={{ color: 'var(--color-text-muted)' }}>Progress</span>
                                  <span className="font-semibold" style={{ color: '#16a34a' }}>{topic.progressPct}%</span>
                                </div>
                                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                                  <div className="h-full rounded-full transition-all" style={{ width: `${topic.progressPct}%`, backgroundColor: '#16a34a' }} />
                                </div>
                                <div className="flex items-center justify-between text-xs mt-2">
                                  <span style={{ color: 'var(--color-text-muted)' }}>
                                    {topic.solvedCount}/{topic.totalProblems} Problems Solved
                                  </span>
                                  <span className="font-semibold" style={{ color: '#16a34a' }}>
                                    {topic.totalXp} XP
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openSheet({ kind: 'dsa', id: topic.id })}
                              className="mt-4 w-full py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                              style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                            >
                              Start Learning
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* ==============================================================
                  TAB 3: COMPANIES (Existing Hero + Filter Bar + 12 Company Cards)
                 ============================================================== */}
              {activeTab === 'companies' && (
                <div className="space-y-6">
                  {/* Companies Learning Progress Banner */}
                  <div className="rounded-2xl p-6 border shadow-sm flex flex-col md:flex-row items-center justify-between gap-6" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                    <div className="space-y-3 w-full">
                      <div>
                        <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                          <Sparkles className="w-5 h-5" style={{ color: '#16a34a' }} />
                          Your Companies Learning Progress
                        </h2>
                        <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                          Keep learning, keep growing. Practice real LeetCode interview problems asked by top recruiters.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
                        <div className="p-3 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <CircularRing pct={summary.overallPct} size={52} stroke={5} />
                          <div>
                            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Overall Progress</p>
                            <p className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>{summary.overallPct}%</p>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <BookOpen className="w-5 h-5 shrink-0" style={{ color: '#16a34a' }} />
                          <div>
                            <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                              {summary.companiesPrepared} / {summary.totalCompanies}
                            </p>
                            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Companies Prepared</p>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <Star className="w-5 h-5 shrink-0" style={{ color: '#16a34a' }} />
                          <div>
                            <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>{summary.xpEarned}</p>
                            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>XP Earned</p>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl border flex items-center gap-3" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: '#16a34a' }} />
                          <div>
                            <p className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                              {summary.problemsCompleted} / {summary.totalProblems}
                            </p>
                            <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>Problems Completed</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Filter Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="relative sm:col-span-1">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--color-text-muted)' }} />
                      <input
                        type="text"
                        value={companySearch}
                        onChange={(e) => setCompanySearch(e.target.value)}
                        placeholder="Search companies..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border text-sm outline-none"
                        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                    >
                      <option value="all">All Status</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="not_started">Not Started</option>
                    </select>
                    <select
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                    >
                      <option value="all">All Difficulties</option>
                      <option value="easy">Has Easy</option>
                      <option value="medium">Has Medium</option>
                      <option value="hard">Has Hard</option>
                    </select>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-3 py-2.5 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                    >
                      <option value="default">Default Order</option>
                      <option value="progress_desc">Highest Progress</option>
                      <option value="problems_desc">Most Problems</option>
                      <option value="xp_desc">Highest XP</option>
                    </select>
                  </div>

                  {/* Companies Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredCompanies.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl p-5 border shadow-sm flex flex-col justify-between transition-all hover:shadow-md"
                        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div
                              className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm border shrink-0"
                              style={{ backgroundColor: c.bgTint, color: c.color, borderColor: 'var(--border)' }}
                            >
                              {c.short}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-base truncate" style={{ color: 'var(--color-text)' }}>
                                {c.name}
                              </h3>
                              <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                                {c.track}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 mt-4">
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                              Easy {c.easyCount}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                              Med {c.medCount}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                              Hard {c.hardCount}
                            </span>
                          </div>

                          <div className="mt-4">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span style={{ color: 'var(--color-text-muted)' }}>Your Progress</span>
                              <span className="font-bold" style={{ color: '#16a34a' }}>{c.progressPct}%</span>
                            </div>
                            <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                              <div className="h-full rounded-full transition-all" style={{ width: `${c.progressPct}%`, backgroundColor: '#16a34a' }} />
                            </div>
                            <p className="text-xs mt-2 flex items-center gap-1.5" style={{ color: 'var(--color-text-muted)' }}>
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.solvedCount > 0 ? '#16a34a' : 'var(--border-strong)' }} />
                              {c.solvedCount} / {c.totalProblems} Problems Solved
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                          <span className="text-xs font-bold flex items-center gap-1" style={{ color: '#16a34a' }}>
                            <Star className="w-3.5 h-3.5" />
                            {c.totalXp} XP
                          </span>
                          <button
                            type="button"
                            onClick={() => openSheet({ kind: 'company', id: c.id })}
                            className="px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                            style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                          >
                            Select Company
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ==============================================================
                  TAB 4: ROADMAPS (Start Your Journey + Multi-Level Explorer)
                 ============================================================== */}
              {activeTab === 'roadmaps' && (
                <div className="space-y-6">
                  {!selectedRoadmap ? (
                    <>
                      <div className="rounded-2xl p-6 border shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                        <h2 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
                          Start Your Journey
                        </h2>
                        <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
                          Choose a structured multi-level placement roadmap tailored to your career goal and unlock CG Coins level by level.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {(data?.roadmaps || []).map((rm) => (
                          <div
                            key={rm.id}
                            className="rounded-2xl p-5 border shadow-sm flex flex-col justify-between transition-all hover:shadow-md"
                            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                                  style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a' }}
                                >
                                  {rm.statusTag}
                                </span>
                                <span className="text-xs font-bold flex items-center gap-1" style={{ color: '#d97706' }}>
                                  <Coins className="w-3.5 h-3.5" />
                                  +{rm.coinsReward} CG Coins
                                </span>
                              </div>

                              <h3 className="text-lg font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
                                {rm.name}
                              </h3>
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                                {rm.description}
                              </p>

                              <div className="flex items-center justify-between text-xs pt-2" style={{ color: 'var(--color-text-muted)' }}>
                                <span>{rm.completedLevels} / {rm.totalLevels} Levels</span>
                                <span>{rm.solvedProblems} / {rm.totalProblems} Problems</span>
                              </div>
                              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                                <div className="h-full rounded-full transition-all" style={{ width: `${rm.progressPct}%`, backgroundColor: '#16a34a' }} />
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedRoadmapId(rm.id)}
                              className="mt-5 w-full py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer"
                              style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                            >
                              {rm.progressPct > 0 ? 'Continue Roadmap →' : 'Select Roadmap'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    /* Selected Roadmap Multi-Level Timeline View */
                    <div className="space-y-5">
                      <div className="rounded-2xl p-6 border shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedRoadmapId(null)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold mb-3 hover:underline cursor-pointer"
                          style={{ color: '#16a34a' }}
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to All Roadmaps
                        </button>

                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div>
                            <h2 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
                              {selectedRoadmap.name}
                            </h2>
                            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
                              {selectedRoadmap.description}
                            </p>
                          </div>
                          <div className="flex items-center gap-5 shrink-0">
                            <div className="text-right">
                              <p className="text-sm font-bold" style={{ color: '#16a34a' }}>
                                {selectedRoadmap.completedLevels} / {selectedRoadmap.totalLevels} Levels Completed
                              </p>
                              <p className="text-xs" style={{ color: '#d97706' }}>
                                Earned {selectedRoadmap.earnedCoins} / {selectedRoadmap.coinsReward} CG Coins
                              </p>
                            </div>
                            <CircularRing pct={selectedRoadmap.progressPct} size={60} stroke={6} />
                          </div>
                        </div>
                      </div>

                      {/* Numbered Vertical Levels */}
                      <div className="space-y-4">
                        {selectedRoadmap.levels.map((lvl) => (
                          <div key={lvl.id} className="flex items-stretch gap-3 sm:gap-4">
                            {/* Left Number Circle + Connector */}
                            <div className="flex flex-col items-center shrink-0 pt-5">
                              <div
                                className="w-8 h-8 rounded-full border flex items-center justify-center text-xs font-bold"
                                style={{
                                  backgroundColor: lvl.completed ? '#16a34a' : 'var(--bg-card)',
                                  borderColor: lvl.completed ? '#16a34a' : 'var(--border-strong)',
                                  color: lvl.completed ? '#ffffff' : 'var(--color-text-muted)',
                                }}
                              >
                                {lvl.completed ? <Check className="w-4 h-4" /> : lvl.number}
                              </div>
                              <div className="w-0.5 flex-1 mt-2" style={{ backgroundColor: 'var(--border)' }} />
                            </div>

                            {/* Level Card */}
                            <div
                              className="flex-1 rounded-2xl p-5 border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                              style={{ backgroundColor: 'var(--bg-card)', borderColor: lvl.completed ? 'rgba(22,163,74,0.4)' : 'var(--border)' }}
                            >
                              <div className="flex-1 space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-base sm:text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                                    {lvl.title}
                                  </h3>
                                  {lvl.completed && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a' }}>
                                      Completed ✓
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                                  {lvl.description}
                                </p>
                                <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                                  <span>{lvl.solvedCount} / {lvl.totalProblems} Problems</span>
                                  <span style={{ color: '#d97706', fontWeight: 600 }}>+{lvl.coins} CG Coins</span>
                                  <span>2 Rewards</span>
                                </div>

                                <div>
                                  <div className="flex items-center justify-between text-[11px] mb-1">
                                    <span style={{ color: 'var(--color-text-muted)' }}>Progress</span>
                                    <span className="font-semibold" style={{ color: '#16a34a' }}>{lvl.progressPct}%</span>
                                  </div>
                                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                                    <div className="h-full rounded-full transition-all" style={{ width: `${lvl.progressPct}%`, backgroundColor: '#16a34a' }} />
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => openSheet({ kind: 'roadmapLevel', id: selectedRoadmap.id, levelId: lvl.id })}
                                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shrink-0 transition-all cursor-pointer"
                                style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                              >
                                {lvl.solvedCount > 0 ? 'Continue Level →' : 'Explore Problems →'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==============================================================
                  TAB 5: ANALYSIS (Placement Analysis + Coding Analysis)
                 ============================================================== */}
              {activeTab === 'analysis' && data?.analysis && (
                <div className="space-y-6">
                  {/* Analysis Sub-toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                        Performance &amp; Placement Analysis
                      </h2>
                      <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-muted)' }}>
                        Computed live from your solved LeetCode interview problems, difficulty spread, and department rank.
                      </p>
                    </div>
                    <div className="inline-flex p-1 rounded-xl border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                      <button
                        type="button"
                        onClick={() => setAnalysisSubTab('placement')}
                        className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
                        style={{
                          backgroundColor: analysisSubTab === 'placement' ? '#16a34a' : 'transparent',
                          color: analysisSubTab === 'placement' ? '#ffffff' : 'var(--color-text-muted)',
                        }}
                      >
                        Placement Analysis
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnalysisSubTab('coding')}
                        className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer"
                        style={{
                          backgroundColor: analysisSubTab === 'coding' ? '#16a34a' : 'transparent',
                          color: analysisSubTab === 'coding' ? '#ffffff' : 'var(--color-text-muted)',
                        }}
                      >
                        Coding Analysis
                      </button>
                    </div>
                  </div>

                  {analysisSubTab === 'placement' ? (
                    <div className="space-y-6">
                      {/* Green HireScore Gradient Card */}
                      <div
                        className="rounded-2xl p-6 sm:p-7 shadow-md text-white"
                        style={{
                          background: 'linear-gradient(135deg, #0f5132 0%, #15803d 55%, #16a34a 100%)',
                        }}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                          <div className="flex items-center gap-5">
                            <CircularRing
                              pct={data.analysis.hireScore}
                              size={92}
                              stroke={8}
                              trackColor="rgba(255,255,255,0.22)"
                              strokeColor="#ffffff"
                              textColor="#ffffff"
                              subtext="/ 100"
                            />
                            <div className="space-y-2">
                              <p className="text-xs font-bold uppercase tracking-widest opacity-90">
                                YOUR HIRESCORE ({data.analysis.hireScore} / 100)
                              </p>
                              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold" style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}>
                                {data.analysis.hireScore >= data.analysis.readyThreshold
                                  ? 'Placement Ready ✓'
                                  : `Not Placement Ready - Need +${data.analysis.needPoints} pts`}
                              </div>
                              <p className="text-xs opacity-90">
                                Sri Shakthi Institute of Engineering and Technology · Rank #{data.analysis.rank} / {data.analysis.totalStudents}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            {[
                              { label: 'FAANG', score: data.analysis.categoryScores?.faang || 0 },
                              { label: 'Product', score: data.analysis.categoryScores?.product || 0 },
                              { label: 'Service', score: data.analysis.categoryScores?.service || 0 },
                            ].map((tier) => (
                              <div
                                key={tier.label}
                                className="px-4 py-3 rounded-xl text-center"
                                style={{ backgroundColor: 'rgba(255,255,255,0.14)' }}
                              >
                                <p className="text-[11px] uppercase tracking-wider opacity-85">{tier.label}</p>
                                <p className="text-lg font-bold mt-0.5">{tier.score}%</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Threshold Bar */}
                        <div className="mt-6">
                          <div className="flex items-center justify-between text-[11px] mb-1.5 opacity-90">
                            <span>Current HireScore: {data.analysis.hireScore}%</span>
                            <span>Ready Threshold: {data.analysis.readyThreshold}%</span>
                          </div>
                          <div className="h-2.5 rounded-full overflow-hidden relative" style={{ backgroundColor: 'rgba(255,255,255,0.22)' }}>
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${data.analysis.hireScore}%`, backgroundColor: '#ffffff' }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Today's Mission */}
                      <div className="rounded-2xl p-5 border shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-bold text-base flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                            <Target className="w-4 h-4" style={{ color: '#16a34a' }} />
                            Today&apos;s Mission ({summary.todaySolvedCount} / {summary.dailyGoalTarget} Daily Goal)
                          </h3>
                          <span className="text-xs font-semibold" style={{ color: '#16a34a' }}>
                            Recommended Unsolved Problems
                          </span>
                        </div>

                        {data.analysis.todayMission?.length === 0 ? (
                          <p className="text-sm" style={{ color: '#16a34a' }}>
                            Amazing! You solved every problem in our sheet catalog!
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {data.analysis.todayMission.map((m) => (
                              <div
                                key={m.id}
                                className="p-4 rounded-xl border flex flex-col justify-between gap-3"
                                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span
                                      className="text-[10px] font-bold px-2 py-0.5 rounded-md border"
                                      style={{
                                        backgroundColor: (DIFF_STYLE[m.difficulty] || DIFF_STYLE.Easy).bg,
                                        color: (DIFF_STYLE[m.difficulty] || DIFF_STYLE.Easy).color,
                                        borderColor: (DIFF_STYLE[m.difficulty] || DIFF_STYLE.Easy).border,
                                      }}
                                    >
                                      {m.difficulty}
                                    </span>
                                    <span className="text-xs font-bold" style={{ color: '#16a34a' }}>+{m.xp} XP</span>
                                  </div>
                                  <p className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>{m.title}</p>
                                  <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-muted)' }}>{m.topic}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleProblem(m)}
                                    className="flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--color-text)', borderColor: 'var(--border)' }}
                                  >
                                    Mark Done
                                  </button>
                                  <a
                                    href={m.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-semibold"
                                    style={{ backgroundColor: '#16a34a', color: '#ffffff' }}
                                  >
                                    Solve
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Company Readiness Radar */}
                      <div className="rounded-2xl p-5 border shadow-sm space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <h3 className="font-bold text-base" style={{ color: 'var(--color-text)' }}>
                              Company Readiness Radar
                            </h3>
                            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                              Reach 75%+ sheet completion to mark Ready for a company&apos;s coding rounds.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={radarSearch}
                              onChange={(e) => setRadarSearch(e.target.value)}
                              placeholder="Filter company..."
                              className="px-3 py-1.5 rounded-xl border text-xs outline-none"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                            />
                            {['all', 'ready', 'not_ready'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setRadarStatus(st)}
                                className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                                style={{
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

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {filteredRadar.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('companies');
                                openSheet({ kind: 'company', id: c.id });
                              }}
                              className="text-left p-4 rounded-xl border transition-all hover:shadow-sm cursor-pointer"
                              style={{ backgroundColor: 'var(--bg-input)', borderColor: c.ready ? 'rgba(22,163,74,0.45)' : 'var(--border)' }}
                            >
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2.5">
                                  <div
                                    className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs border"
                                    style={{ backgroundColor: c.bgTint, color: c.color, borderColor: 'var(--border)' }}
                                  >
                                    {c.short}
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>{c.name}</p>
                                    <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                                      Solved {c.solvedCount} / {c.totalProblems}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor: c.ready ? 'rgba(22,163,74,0.14)' : 'rgba(239,68,68,0.12)',
                                    color: c.ready ? '#16a34a' : '#ef4444',
                                  }}
                                >
                                  {c.ready ? 'Ready ✓' : 'Not Ready'}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden my-2" style={{ backgroundColor: 'var(--bg-hover)' }}>
                                <div className="h-full rounded-full" style={{ width: `${c.pct}%`, backgroundColor: c.ready ? '#16a34a' : '#d97706' }} />
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold" style={{ color: 'var(--color-text)' }}>{c.pct}% Score</span>
                                <span style={{ color: 'var(--color-text-muted)' }}>
                                  {c.ready ? 'Target met' : `Need +${c.needPct}% to reach Ready`}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Coding Analysis View */
                    <div className="space-y-6">
                      {/* Top 4 Metric Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                          <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Problems Solved</p>
                          <p className="text-2xl font-bold mt-1" style={{ color: 'var(--color-text)' }}>
                            {data.analysis.codingAnalysis.uniqueSolvedCount}
                            <span className="text-sm font-normal" style={{ color: 'var(--color-text-muted)' }}>
                              {' '}/ {data.analysis.codingAnalysis.uniqueTotalCount}
                            </span>
                          </p>
                          <p className="text-[11px] mt-1" style={{ color: '#16a34a' }}>
                            {data.analysis.codingAnalysis.leetcodeSolvedExternal > 0
                              ? `+ ${data.analysis.codingAnalysis.leetcodeSolvedExternal} synced LeetCode profile`
                              : 'Unique sheets solved'}
                          </p>
                        </div>

                        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                          <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Difficulty Split</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>
                              E {data.analysis.codingAnalysis.easySolved}
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>
                              M {data.analysis.codingAnalysis.medSolved}
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>
                              H {data.analysis.codingAnalysis.hardSolved}
                            </span>
                          </div>
                          <p className="text-[11px] mt-2" style={{ color: 'var(--color-text-muted)' }}>
                            Catalog: {data.analysis.codingAnalysis.easyTotal}E / {data.analysis.codingAnalysis.medTotal}M / {data.analysis.codingAnalysis.hardTotal}H
                          </p>
                        </div>

                        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                          <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Rank Percentile</p>
                          <p className="text-2xl font-bold mt-1" style={{ color: '#16a34a' }}>
                            Top {Math.max(1, 100 - data.analysis.rankPercentile)}%
                          </p>
                          <p className="text-[11px] mt-1" style={{ color: 'var(--color-text-muted)' }}>
                            Rank #{data.analysis.rank} of {data.analysis.totalStudents} CSE students
                          </p>
                        </div>

                        <div className="rounded-2xl p-4 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                          <p className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>Consistency Score</p>
                          <p className="text-2xl font-bold mt-1" style={{ color: 'var(--color-text)' }}>
                            {data.analysis.codingAnalysis.consistencyScore}%
                          </p>
                          <p className="text-[11px] mt-1" style={{ color: 'var(--color-text-muted)' }}>
                            Current streak: {summary.currentStreak} day(s)
                          </p>
                        </div>
                      </div>

                      {/* Difficulty Donut + Skills Radar */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-5 rounded-2xl p-5 border flex flex-col justify-between" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                          <h3 className="font-bold text-base mb-4" style={{ color: 'var(--color-text)' }}>
                            Difficulty Distribution
                          </h3>
                          <div className="flex flex-col sm:flex-row items-center justify-around gap-5 my-auto">
                            <DifficultyDonut
                              easySolved={data.analysis.codingAnalysis.easySolved}
                              medSolved={data.analysis.codingAnalysis.medSolved}
                              hardSolved={data.analysis.codingAnalysis.hardSolved}
                            />
                            <div className="space-y-3 w-full sm:w-auto min-w-[140px]">
                              {[
                                { label: 'Easy', val: data.analysis.codingAnalysis.easySolved, tot: data.analysis.codingAnalysis.easyTotal, color: '#10b981' },
                                { label: 'Medium', val: data.analysis.codingAnalysis.medSolved, tot: data.analysis.codingAnalysis.medTotal, color: '#f59e0b' },
                                { label: 'Hard', val: data.analysis.codingAnalysis.hardSolved, tot: data.analysis.codingAnalysis.hardTotal, color: '#ef4444' },
                              ].map((d) => (
                                <div key={d.label} className="flex items-center justify-between text-xs">
                                  <span className="flex items-center gap-2 font-semibold" style={{ color: 'var(--color-text)' }}>
                                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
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

                        <div className="lg:col-span-7 rounded-2xl p-5 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                          <h3 className="font-bold text-base mb-4" style={{ color: 'var(--color-text)' }}>
                            Skills Breakdown &amp; Performance Radar
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                            <SkillsRadarSvg skills={data.analysis.codingAnalysis.skillsBreakdown} />
                            <div className="space-y-3">
                              {data.analysis.codingAnalysis.skillsBreakdown.map((sk) => {
                                const tb = TIER_BADGE[sk.tier] || TIER_BADGE['NOT STARTED'];
                                return (
                                  <div key={sk.name}>
                                    <div className="flex items-center justify-between text-xs mb-1">
                                      <span className="font-semibold truncate pr-2" style={{ color: 'var(--color-text)' }}>{sk.name}</span>
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style={{ backgroundColor: tb.bg, color: tb.color }}>
                                        {sk.tier}
                                      </span>
                                    </div>
                                    <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                                      <div className="h-full rounded-full" style={{ width: `${sk.pct}%`, backgroundColor: '#16a34a' }} />
                                    </div>
                                    <p className="text-[11px] mt-0.5 text-right" style={{ color: 'var(--color-text-muted)' }}>
                                      {sk.solved} / {sk.total} ({sk.pct}%)
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Positives & Improvements Insights */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="rounded-2xl p-5 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'rgba(16,185,129,0.3)' }}>
                          <h4 className="font-bold text-sm flex items-center gap-2 mb-3" style={{ color: '#10b981' }}>
                            <TrendingUp className="w-4 h-4" />
                            Strengths &amp; Positives
                          </h4>
                          <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--color-text)' }}>
                            {data.analysis.codingAnalysis.positives.map((p, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: '#10b981' }} />
                                <span>{p}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-2xl p-5 border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'rgba(245,158,11,0.3)' }}>
                          <h4 className="font-bold text-sm flex items-center gap-2 mb-3" style={{ color: '#d97706' }}>
                            <AlertCircle className="w-4 h-4" />
                            Actionable Improvements
                          </h4>
                          <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--color-text)' }}>
                            {(data.analysis.codingAnalysis.improvements.length > 0
                              ? data.analysis.codingAnalysis.improvements
                              : ['Great momentum — keep solving Medium & Hard problems from FAANG sheets!']
                            ).map((imp, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <Circle className="w-3 h-3 shrink-0 mt-1" style={{ color: '#d97706' }} />
                                <span>{imp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==============================================================
                  TAB 6: BOARD (Department Placement Prep Leaderboard)
                 ============================================================== */}
              {activeTab === 'board' && (
                <div className="space-y-5">
                  <div className="rounded-2xl p-6 border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                    <div>
                      <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--color-text)' }}>
                        <Trophy className="w-5 h-5" style={{ color: '#16a34a' }} />
                        Department Placement Prep Board
                      </h2>
                      <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                        Live department standings ranked by Placement Prep XP earned, solved LeetCode problems, and coding consistency.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="text"
                        value={boardSearch}
                        onChange={(e) => setBoardSearch(e.target.value)}
                        placeholder="Search student or roll no..."
                        className="px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                      />
                      <select
                        value={boardClass}
                        onChange={(e) => setBoardClass(e.target.value)}
                        className="px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--color-text)' }}
                      >
                        <option value="all">All Classes</option>
                        {['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'].map((cls) => (
                          <option key={cls} value={cls}>{cls}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-2xl border overflow-hidden shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="border-b" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                          <tr style={{ color: 'var(--color-text-muted)' }}>
                            <th className="py-3.5 px-4 font-semibold">Rank</th>
                            <th className="py-3.5 px-4 font-semibold">Student</th>
                            <th className="py-3.5 px-4 font-semibold">Class</th>
                            <th className="py-3.5 px-4 font-semibold">Problems Solved</th>
                            <th className="py-3.5 px-4 font-semibold">XP Earned</th>
                            <th className="py-3.5 px-4 font-semibold">Active Days</th>
                            <th className="py-3.5 px-4 font-semibold">CG Coins</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                          {filteredBoard.map((row) => {
                            const isMe = row.user_id === user?.id;
                            return (
                              <tr
                                key={row.user_id}
                                style={{
                                  backgroundColor: isMe ? 'rgba(22, 163, 74, 0.08)' : 'transparent',
                                }}
                              >
                                <td className="py-3 px-4 font-bold" style={{ color: row.rank <= 3 ? '#16a34a' : 'var(--color-text)' }}>
                                  #{row.rank}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                                      {row.name}
                                    </span>
                                    {isMe && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: '#16a34a', color: '#ffffff' }}>
                                        YOU
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                                    {row.roll_no} · {row.reg_no}
                                  </p>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>
                                    {row.class}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-semibold" style={{ color: 'var(--color-text)' }}>
                                  {row.problemsSolved}
                                </td>
                                <td className="py-3 px-4 font-bold" style={{ color: '#16a34a' }}>
                                  {row.xpEarned} XP
                                </td>
                                <td className="py-3 px-4" style={{ color: 'var(--color-text-muted)' }}>
                                  {row.activeDays}d
                                </td>
                                <td className="py-3 px-4 font-semibold" style={{ color: '#d97706' }}>
                                  {row.coins}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ==============================================================
            PERSISTENT RIGHT SIDEBAR (Calendar, Daily Goal, Heatmap, Coins Wallet)
           ============================================================== */}
        {showSidebar && (
          <aside className="xl:col-span-3 space-y-4">
            {/* Activity Calendar */}
            <div className="rounded-2xl p-4 border shadow-sm" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--color-text)' }}>
                  Activity Calendar
                </h3>
                <div className="flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                  <button type="button" onClick={prevMonth} className="p-1 rounded-lg hover:opacity-75 cursor-pointer">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="min-w-[46px] text-center">{MONTH_NAMES[calMonth]}</span>
                  <button type="button" onClick={nextMonth} className="p-1 rounded-lg hover:opacity-75 cursor-pointer">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold mb-1.5" style={{ color: 'var(--color-text-muted)' }}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} />;
                  let bg = 'transparent';
                  let color = 'var(--color-text)';
                  if (cell.count > 0) {
                    bg = cell.count >= 3 ? '#15803d' : '#16a34a';
                    color = '#ffffff';
                  }
                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.dateStr}: ${cell.count} problem(s)`}
                      className="h-7 rounded-lg flex items-center justify-center font-medium transition-all"
                      style={{
                        backgroundColor: cell.isToday && cell.count === 0 ? '#16a34a' : bg,
                        color: cell.isToday && cell.count === 0 ? '#ffffff' : color,
                        outline: cell.isToday ? '2px solid rgba(22,163,74,0.4)' : undefined,
                      }}
                    >
                      {cell.day}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-1 mt-3 text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
                <span>Less</span>
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--bg-hover)' }} />
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'rgba(22,163,74,0.35)' }} />
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: '#16a34a' }} />
                <span>More</span>
              </div>
            </div>

            {/* Daily Goal */}
            <div className="rounded-2xl p-4 border shadow-sm space-y-2.5" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>Daily Goal</h3>
                <button
                  type="button"
                  onClick={() => setShowGoalModal(true)}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: '#16a34a' }}
                >
                  View
                </button>
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                Solve {summary.dailyGoalTarget} problems today.
              </p>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-hover)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((summary.todaySolvedCount / Math.max(1, summary.dailyGoalTarget)) * 100))}%`,
                      backgroundColor: '#16a34a',
                    }}
                  />
                </div>
                <span className="text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                  {summary.todaySolvedCount} / {summary.dailyGoalTarget}
                </span>
              </div>
            </div>

            {/* Streak Heatmap */}
            <div className="rounded-2xl p-4 border shadow-sm space-y-3" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--color-text)' }}>
                <Flame className="w-4 h-4" style={{ color: '#16a34a' }} />
                Streak Heatmap
              </h3>
              <div className="grid grid-cols-7 gap-1.5">
                {(data?.streakHeatmap || []).map((cell) => (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} solved`}
                    className="aspect-square rounded-md border"
                    style={{
                      backgroundColor:
                        cell.count >= 3
                          ? '#15803d'
                          : cell.count > 0
                          ? '#16a34a'
                          : 'var(--bg-hover)',
                      borderColor: cell.isToday ? '#16a34a' : 'transparent',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* 3 Mini Stat Boxes */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl p-3 border text-center" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <p className="text-lg font-bold" style={{ color: '#16a34a' }}>{summary.currentStreak}</p>
                <p className="text-[10px] leading-tight mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Current Streak</p>
              </div>
              <div className="rounded-2xl p-3 border text-center" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <p className="text-lg font-bold" style={{ color: '#16a34a' }}>{summary.longestStreak}</p>
                <p className="text-[10px] leading-tight mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Longest Streak</p>
              </div>
              <div className="rounded-2xl p-3 border text-center" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <p className="text-lg font-bold" style={{ color: '#16a34a' }}>{summary.uniqueSolvedCount}</p>
                <p className="text-[10px] leading-tight mt-0.5" style={{ color: 'var(--color-text-muted)' }}>Problems Solved</p>
              </div>
            </div>

            {/* Coins Wallet */}
            <div className="rounded-2xl p-4 border shadow-sm space-y-2.5" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
              <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>Coins Wallet</h3>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(245, 158, 11, 0.16)', color: '#d97706' }}>
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-base font-bold leading-none" style={{ color: 'var(--color-text)' }}>{summary.coins}</p>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>CG Coins</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWalletModal(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--color-text)', borderColor: 'var(--border)' }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowGoalModal(false)}>
          <div
            className="w-full max-w-md rounded-2xl p-6 border shadow-xl space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>Daily Placement Goal</h3>
              <button type="button" onClick={() => setShowGoalModal(false)} className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--color-text-muted)' }}>
                Close
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              You have completed <strong>{summary.todaySolvedCount}</strong> of <strong>{summary.dailyGoalTarget}</strong> problems today.
              Pick any recommended problem below to open on LeetCode:
            </p>
            <div className="space-y-2">
              {(data?.analysis?.todayMission || []).map((m) => (
                <a
                  key={m.id}
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 rounded-xl border hover:opacity-90"
                  style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}
                >
                  <div>
                    <p className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>{m.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>{m.topic} · {m.difficulty}</p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5" style={{ color: '#16a34a' }} />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Coins Wallet Modal */}
      {showWalletModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setShowWalletModal(false)}>
          <div
            className="w-full max-w-md rounded-2xl p-6 border shadow-xl space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>CG Coins Wallet</h3>
              <button type="button" onClick={() => setShowWalletModal(false)} className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--color-text-muted)' }}>
                Close
              </button>
            </div>
            <div className="p-4 rounded-xl border flex items-center justify-between" style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}>
              <div>
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Available Balance</p>
                <p className="text-2xl font-bold" style={{ color: '#d97706' }}>{summary.coins} CG Coins</p>
              </div>
              <div className="text-right">
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Total XP</p>
                <p className="text-base font-bold" style={{ color: '#16a34a' }}>{summary.xpEarned} XP</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
              You earn <strong>1 CG Coin per 10 XP</strong> solved across LeetCode company sheets, DSA topics, Language tracks, and Roadmaps. Keep completing roadmap levels to boost your department Board rank!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
