import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, BookOpen, Star, CheckCircle2, Circle, Search,
  ChevronLeft, ChevronRight, ExternalLink, ArrowLeft, Flame,
  Coins, RefreshCw, Info, Check
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../contexts/AuthContext';

const DIFF_STYLE = {
  Easy: { bg: 'rgba(16, 185, 129, 0.14)', color: '#10b981', border: 'rgba(16, 185, 129, 0.28)' },
  Medium: { bg: 'rgba(245, 158, 11, 0.14)', color: '#d97706', border: 'rgba(245, 158, 11, 0.28)' },
  Hard: { bg: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: 'rgba(239, 68, 68, 0.28)' },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function PlacementPrep() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);

  // Filters on company grid
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  // Filters inside selected company problems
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
      showToast(err.response?.data?.error || 'Failed to load placement tracker.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTracker();
  }, [loadTracker]);

  const handleToggleProblem = async (problem) => {
    if (togglingId === problem.id) return;
    setTogglingId(problem.id);
    try {
      const res = await client.post('/placement-prep/toggle', {
        problem_id: problem.id,
        company_id: problem.company_id,
        solved: !problem.solved,
      });
      setData(res.data);
      showToast(!problem.solved
        ? `Marked "${problem.title}" solved (+${problem.xp} XP)`
        : `Removed "${problem.title}" from solved`
      );
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update progress.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSyncLeetcode = async () => {
    if (syncingLc) return;
    setSyncingLc(true);
    try {
      const res = await client.post('/placement-prep/sync-leetcode');
      setData(res.data);
      showToast(res.data?.message || 'Synced recent LeetCode submissions!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not sync from LeetCode.', 'error');
    } finally {
      setSyncingLc(false);
    }
  };

  const summary = data?.summary || {
    overallPct: 0,
    companiesPrepared: 0,
    totalCompanies: 0,
    xpEarned: 0,
    problemsCompleted: 0,
    totalProblems: 0,
    dailyGoalTarget: 3,
    todaySolvedCount: 0,
    currentStreak: 0,
    longestStreak: 0,
    coins: 0,
    todayStr: '',
  };

  const activityByDate = data?.activityByDate || {};
  const streakHeatmap = data?.streakHeatmap || [];
  const companies = data?.companies || [];

  const filteredCompanies = useMemo(() => {
    let list = [...companies];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((c) =>
        c.name.toLowerCase().includes(q) ||
        c.track.toLowerCase().includes(q) ||
        c.problems.some((p) => p.title.toLowerCase().includes(q) || p.topic.toLowerCase().includes(q))
      );
    }
    if (statusFilter === 'completed') list = list.filter((c) => c.completed);
    else if (statusFilter === 'in_progress') list = list.filter((c) => c.solvedCount > 0 && !c.completed);
    else if (statusFilter === 'not_started') list = list.filter((c) => c.solvedCount === 0);

    if (difficultyFilter === 'easy') list = list.filter((c) => c.easyCount > 0);
    else if (difficultyFilter === 'medium') list = list.filter((c) => c.medCount > 0);
    else if (difficultyFilter === 'hard') list = list.filter((c) => c.hardCount > 0);

    if (sortBy === 'progress') list.sort((a, b) => b.progressPct - a.progressPct || b.solvedCount - a.solvedCount);
    else if (sortBy === 'xp') list.sort((a, b) => b.totalXp - a.totalXp);
    else if (sortBy === 'problems') list.sort((a, b) => b.totalProblems - a.totalProblems);

    return list;
  }, [companies, search, statusFilter, difficultyFilter, sortBy]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) || null,
    [companies, selectedCompanyId]
  );

  const selectedTopics = useMemo(() => {
    if (!selectedCompany) return [];
    return [...new Set(selectedCompany.problems.map((p) => p.topic))].sort();
  }, [selectedCompany]);

  const filteredProblems = useMemo(() => {
    if (!selectedCompany) return [];
    return selectedCompany.problems.filter((p) => {
      if (probDiff !== 'all' && p.difficulty !== probDiff) return false;
      if (probTopic !== 'all' && p.topic !== probTopic) return false;
      if (probSearch.trim()) {
        const q = probSearch.trim().toLowerCase();
        if (!p.title.toLowerCase().includes(q) && !p.topic.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [selectedCompany, probDiff, probTopic, probSearch]);

  const todaySolvedList = useMemo(() => {
    if (!summary.todayStr) return [];
    const out = [];
    for (const c of companies) {
      for (const p of c.problems) {
        if (p.solved && p.solvedDate === summary.todayStr) {
          out.push({ ...p, companyName: c.name });
        }
      }
    }
    return out;
  }, [companies, summary.todayStr]);

  // Calendar days calculation
  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(calMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      const key = `${calYear}-${mStr}-${dStr}`;
      cells.push({
        day: d,
        dateKey: key,
        count: activityByDate[key] || 0,
        isToday: key === summary.todayStr,
      });
    }
    return cells;
  }, [calYear, calMonth, activityByDate, summary.todayStr]);

  const shiftMonth = (delta) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  // SVG Ring math
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - (summary.overallPct || 0) / 100);

  const dailyPct = Math.min(100, Math.round(((summary.todaySolvedCount || 0) / (summary.dailyGoalTarget || 3)) * 100));

  if (loading) {
    return (
      <div className="page-content">
        <div className="loading-screen"><div className="spinner" /></div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="container">
        {toast && (
          <div className="card animate-fadeInUp" style={{
            position: 'fixed', top: 82, right: 24, zIndex: 1200,
            padding: '12px 18px', background: 'var(--bg-card)', color: 'var(--color-text)',
            border: '1px solid var(--border)',
            borderLeft: `4px solid ${toast.type === 'error' ? '#ef4444' : 'var(--color-green)'}`,
            boxShadow: '0 10px 28px rgba(0,0,0,0.22)', fontWeight: 600, fontSize: 13
          }}>
            {toast.msg}
          </div>
        )}

        <div className="prep-layout">
          {/* ─── LEFT MAIN COLUMN ─── */}
          <div className="prep-main">
            {/* Hero Learning Progress Card */}
            <div className="card prep-hero-card animate-fadeInUp">
              <div className="prep-hero-left">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                  <Sparkles size={20} style={{ color: '#10b981' }} />
                  <h1 className="prep-hero-title">Your Companies Learning Progress</h1>
                </div>
                <p className="prep-hero-sub">Keep learning, keep growing. You've got this!</p>

                <div className="prep-hero-stats">
                  <div className="prep-stat-ring-wrap">
                    <div className="prep-ring-box">
                      <svg width="64" height="64" viewBox="0 0 64 64">
                        <circle
                          cx="32" cy="32" r={ringRadius}
                          fill="none"
                          stroke="var(--border-strong)"
                          strokeWidth="5"
                        />
                        <circle
                          cx="32" cy="32" r={ringRadius}
                          fill="none"
                          stroke="#16a34a"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          transform="rotate(-90 32 32)"
                          style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                        />
                      </svg>
                      <span className="prep-ring-val">{summary.overallPct}%</span>
                    </div>
                    <span className="prep-stat-label">Overall Progress</span>
                  </div>

                  <div className="prep-stat-divider" />

                  <div className="prep-stat-item">
                    <div className="prep-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#16a34a' }}>
                      <BookOpen size={17} />
                    </div>
                    <div>
                      <div className="prep-stat-num">{summary.companiesPrepared} / {summary.totalCompanies}</div>
                      <div className="prep-stat-label">Companies Prepared</div>
                    </div>
                  </div>

                  <div className="prep-stat-divider" />

                  <div className="prep-stat-item">
                    <div className="prep-stat-icon" style={{ background: 'rgba(22, 163, 74, 0.12)', color: '#16a34a' }}>
                      <Star size={17} fill="currentColor" />
                    </div>
                    <div>
                      <div className="prep-stat-num">{summary.xpEarned}</div>
                      <div className="prep-stat-label">XP Earned</div>
                    </div>
                  </div>

                  <div className="prep-stat-divider" />

                  <div className="prep-stat-item">
                    <div className="prep-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#16a34a' }}>
                      <CheckCircle2 size={17} />
                    </div>
                    <div>
                      <div className="prep-stat-num">{summary.problemsCompleted} / {summary.totalProblems}</div>
                      <div className="prep-stat-label">Problems Completed</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="prep-monogram-box" title={user?.name || 'Student'}>
                <span>{user?.name?.[0] || 'C'}</span>
              </div>
            </div>

            {/* SELECTED COMPANY PROBLEM SHEET VIEW */}
            {selectedCompany ? (
              <div className="card animate-fadeInUp" style={{ padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => { setSelectedCompanyId(null); setProbSearch(''); setProbDiff('all'); setProbTopic('all'); }}
                      style={{ gap: 6 }}
                    >
                      <ArrowLeft size={14} /> All Companies
                    </button>
                    <div style={{
                      width: 42, height: 42, borderRadius: 10,
                      background: selectedCompany.bgTint, color: selectedCompany.color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 18
                    }}>
                      {selectedCompany.short}
                    </div>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--color-text)' }}>{selectedCompany.name} Sheet</h2>
                      <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                        {selectedCompany.track} · {selectedCompany.solvedCount} / {selectedCompany.totalProblems} solved ({selectedCompany.earnedXp} / {selectedCompany.totalXp} XP)
                      </div>
                    </div>
                  </div>

                  {data?.leetcodeHandle ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleSyncLeetcode}
                      disabled={syncingLc}
                      style={{ gap: 6 }}
                    >
                      <RefreshCw size={14} className={syncingLc ? 'animate-spin' : ''} />
                      {syncingLc ? 'Syncing…' : `Sync LeetCode (@${data.leetcodeHandle})`}
                    </button>
                  ) : (
                    <Link to="/platforms" className="btn btn-secondary btn-sm" style={{ gap: 6 }}>
                      Connect LeetCode for Auto-Sync →
                    </Link>
                  )}
                </div>

                {/* Progress bar */}
                <div style={{ marginBottom: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 600 }}>Sheet Completion</span>
                    <span style={{ color: '#16a34a', fontWeight: 800 }}>{selectedCompany.progressPct}%</span>
                  </div>
                  <div className="prep-progress-track">
                    <div className="prep-progress-fill" style={{ width: `${selectedCompany.progressPct}%` }} />
                  </div>
                </div>

                {/* Problem filters */}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                  <div style={{ position: 'relative', flex: '1 1 220px' }}>
                    <Search size={15} color="var(--color-text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      className="form-input"
                      style={{ paddingLeft: 36, width: '100%' }}
                      placeholder="Search problems or topics..."
                      value={probSearch}
                      onChange={(e) => setProbSearch(e.target.value)}
                    />
                  </div>
                  <select className="form-select" style={{ width: 145 }} value={probDiff} onChange={(e) => setProbDiff(e.target.value)}>
                    <option value="all">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                  <select className="form-select" style={{ width: 165 }} value={probTopic} onChange={(e) => setProbTopic(e.target.value)}>
                    <option value="all">All Topics</option>
                    {selectedTopics.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                {/* Problems List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredProblems.map((prob, idx) => {
                    const ds = DIFF_STYLE[prob.difficulty] || DIFF_STYLE.Easy;
                    const busy = togglingId === prob.id;
                    return (
                      <div
                        key={prob.id}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
                          padding: '12px 14px', borderRadius: 12,
                          border: `1px solid ${prob.solved ? 'rgba(22, 163, 74, 0.35)' : 'var(--border)'}`,
                          background: prob.solved ? 'rgba(22, 163, 74, 0.06)' : 'var(--bg-input)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 220 }}>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleProblem(prob)}
                            aria-label={prob.solved ? `Unmark ${prob.title}` : `Mark ${prob.title} solved`}
                            style={{
                              width: 28, height: 28, borderRadius: 8, cursor: 'pointer', flexShrink: 0,
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              border: `1.5px solid ${prob.solved ? '#16a34a' : 'var(--border-strong)'}`,
                              background: prob.solved ? '#16a34a' : 'transparent',
                              color: prob.solved ? '#ffffff' : 'var(--color-text-muted)',
                            }}
                          >
                            {prob.solved ? <Check size={15} strokeWidth={3} /> : <Circle size={13} opacity={0.4} />}
                          </button>

                          <div>
                            <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--color-text)', textDecoration: prob.solved ? 'line-through' : 'none', opacity: prob.solved ? 0.8 : 1 }}>
                              {idx + 1}. {prob.title}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                              <span className="tag" style={{ fontSize: 11 }}>{prob.topic}</span>
                              <span style={{
                                fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                                background: ds.bg, color: ds.color, border: `1px solid ${ds.border}`
                              }}>
                                {prob.difficulty}
                              </span>
                              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#16a34a' }}>+{prob.xp} XP</span>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${prob.solved ? 'btn-secondary' : 'btn-ghost'}`}
                            disabled={busy}
                            onClick={() => handleToggleProblem(prob)}
                          >
                            {busy ? 'Saving…' : prob.solved ? 'Solved ✓' : 'Mark Solved'}
                          </button>
                          <a
                            href={prob.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                            style={{ gap: 6, background: '#16a34a', borderColor: '#16a34a', color: '#ffffff' }}
                          >
                            Solve on LeetCode <ExternalLink size={13} />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                  {filteredProblems.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 28, color: 'var(--color-text-muted)' }}>
                      No problems match the selected filters.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Search & Filters Bar */}
                <div className="prep-toolbar animate-fadeInUp">
                  <div style={{ position: 'relative', flex: '1 1 240px' }}>
                    <Search size={16} color="var(--color-text-muted)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      className="form-input prep-search-input"
                      placeholder="Search companies..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select className="form-select prep-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">All Status</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="not_started">Not Started</option>
                  </select>
                  <select className="form-select prep-filter-select" value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)}>
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy Focus</option>
                    <option value="medium">Medium Focus</option>
                    <option value="hard">Hard Focus</option>
                  </select>
                  <select className="form-select prep-filter-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                    <option value="default">Default</option>
                    <option value="progress">Highest Progress</option>
                    <option value="xp">Highest XP</option>
                    <option value="problems">Most Problems</option>
                  </select>
                  {data?.leetcodeHandle && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleSyncLeetcode}
                      disabled={syncingLc}
                      style={{ gap: 6, height: 42 }}
                      title={`Sync solved LeetCode problems from @${data.leetcodeHandle}`}
                    >
                      <RefreshCw size={14} className={syncingLc ? 'animate-spin' : ''} /> Sync LC
                    </button>
                  )}
                </div>

                {/* Companies Grid */}
                <div className="prep-companies-grid animate-fadeInUp">
                  {filteredCompanies.map((company) => (
                    <div key={company.id} className="card prep-company-card">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                        <div style={{
                          width: 48, height: 48, borderRadius: 12, flexShrink: 0,
                          background: company.bgTint, color: company.color,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 900, fontSize: 20, border: '1px solid var(--border)'
                        }}>
                          {company.short}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: 'var(--color-text)' }}>
                            {company.name}
                          </h3>
                          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {company.track}
                          </div>
                        </div>
                      </div>

                      {/* Difficulty Counts */}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                        <span className="prep-diff-pill" style={DIFF_STYLE.Easy}>Easy {company.easyCount}</span>
                        <span className="prep-diff-pill" style={DIFF_STYLE.Medium}>Med {company.medCount}</span>
                        <span className="prep-diff-pill" style={DIFF_STYLE.Hard}>Hard {company.hardCount}</span>
                      </div>

                      {/* Progress */}
                      <div style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
                          <span style={{ color: 'var(--color-text-muted)', fontWeight: 600 }}>Your Progress</span>
                          <span style={{ color: '#16a34a', fontWeight: 800 }}>{company.progressPct}%</span>
                        </div>
                        <div className="prep-progress-track">
                          <div className="prep-progress-fill" style={{ width: `${company.progressPct}%` }} />
                        </div>
                      </div>

                      <div style={{ fontSize: 12.5, color: 'var(--color-text)', fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
                        {company.solvedCount} / {company.totalProblems} Problems Solved
                      </div>

                      {/* Footer XP + Select Company */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13.5, fontWeight: 800, color: '#16a34a' }}>
                          <Star size={14} fill="currentColor" /> {company.totalXp} XP
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setSelectedCompanyId(company.id)}
                          style={{
                            background: '#16a34a', color: '#ffffff', fontWeight: 700,
                            border: 'none', padding: '8px 14px', borderRadius: 9, cursor: 'pointer'
                          }}
                        >
                          Select Company
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* ─── RIGHT SIDEBAR ─── */}
          <aside className="prep-sidebar animate-fadeInUp">
            {/* 1. Activity Calendar */}
            <div className="card prep-side-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14.5, color: 'var(--color-text)' }}>
                  Activity Calendar <Info size={13} color="var(--color-text-muted)" />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--color-text)' }}>
                  <button type="button" className="prep-icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                    <ChevronLeft size={14} />
                  </button>
                  <span>{MONTH_NAMES[calMonth]}</span>
                  <button type="button" className="prep-icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month">
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              <div className="prep-cal-weekdays">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                  <span key={`${d}-${i}`}>{d}</span>
                ))}
              </div>
              <div className="prep-cal-grid">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <span key={`empty-${idx}`} />;
                  const hasSolved = cell.count > 0;
                  return (
                    <span
                      key={cell.dateKey}
                      title={`${cell.dateKey}: ${cell.count} solved`}
                      className={`prep-cal-day ${cell.isToday ? 'today' : hasSolved ? 'active' : ''}`}
                    >
                      {cell.day}
                    </span>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4, marginTop: 10, fontSize: 11, color: 'var(--color-text-muted)' }}>
                <span>Less</span>
                <span className="prep-legend-sq" style={{ background: 'var(--bg-hover)' }} />
                <span className="prep-legend-sq" style={{ background: 'rgba(22, 163, 74, 0.35)' }} />
                <span className="prep-legend-sq" style={{ background: 'rgba(22, 163, 74, 0.65)' }} />
                <span className="prep-legend-sq" style={{ background: '#16a34a' }} />
                <span>More</span>
              </div>
            </div>

            {/* 2. Daily Goal */}
            <div className="card prep-side-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14.5, color: 'var(--color-text)' }}>
                  Daily Goal <Info size={13} color="var(--color-text-muted)" />
                </div>
                <button
                  type="button"
                  onClick={() => setShowGoalModal(true)}
                  style={{ background: 'none', border: 'none', color: '#16a34a', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', padding: 0 }}
                >
                  View
                </button>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginBottom: 10 }}>
                Solve {summary.dailyGoalTarget} problems today.
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="prep-progress-track" style={{ flex: 1 }}>
                  <div className="prep-progress-fill" style={{ width: `${dailyPct}%` }} />
                </div>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--color-text)' }}>
                  {summary.todaySolvedCount} / {summary.dailyGoalTarget}
                </span>
              </div>
            </div>

            {/* 3. Streak Heatmap + 3 Mini Cards */}
            <div className="card prep-side-card">
              <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--color-text)', marginBottom: 10 }}>
                Streak Heatmap
              </div>
              <div className="prep-heatmap-grid">
                {streakHeatmap.map((cell) => {
                  let bg = 'var(--bg-hover)';
                  if (cell.count >= 3) bg = '#16a34a';
                  else if (cell.count === 2) bg = 'rgba(22, 163, 74, 0.7)';
                  else if (cell.count === 1) bg = 'rgba(22, 163, 74, 0.38)';
                  return (
                    <div
                      key={cell.date}
                      title={`${cell.date}: ${cell.count} problem(s)`}
                      style={{
                        height: 18,
                        borderRadius: 4,
                        background: bg,
                        border: cell.isToday ? '1.5px solid #16a34a' : '1px solid var(--border)',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <div className="card prep-mini-stat">
                <div className="prep-mini-val">{summary.currentStreak}</div>
                <div className="prep-mini-lbl">Current Streak</div>
              </div>
              <div className="card prep-mini-stat">
                <div className="prep-mini-val">{summary.longestStreak}</div>
                <div className="prep-mini-lbl">Longest Streak</div>
              </div>
              <div className="card prep-mini-stat">
                <div className="prep-mini-val" style={{ color: '#16a34a' }}>{summary.problemsCompleted}</div>
                <div className="prep-mini-lbl">Problems Solved</div>
              </div>
            </div>

            {/* 4. Coins Wallet */}
            <div className="card prep-side-card">
              <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--color-text)', marginBottom: 10 }}>
                Coins Wallet
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%',
                    background: 'rgba(245, 158, 11, 0.16)', color: '#d97706',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    <Coins size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: 17, fontWeight: 900, color: 'var(--color-text)', lineHeight: 1.1 }}>{summary.coins}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>CG Coins</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowWalletModal(true)}
                >
                  Redeem
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Daily Goal View Modal */}
      {showGoalModal && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowGoalModal(false)}>
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Flame size={18} color="#16a34a" /> Today's Daily Goal ({summary.todaySolvedCount}/{summary.dailyGoalTarget})
              </h2>
              <button className="modal-close btn btn-ghost btn-sm" onClick={() => setShowGoalModal(false)}>✕</button>
            </div>
            {todaySolvedList.length === 0 ? (
              <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>
                No problems solved today yet. Select any company card, open a LeetCode problem to solve, and mark it solved!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {todaySolvedList.map((p) => (
                  <div key={p.id} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-hover)' }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--color-text)' }}>{p.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{p.companyName} · {p.difficulty} · +{p.xp} XP</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Coins Wallet Modal */}
      {showWalletModal && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowWalletModal(false)}>
          <div className="modal" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Coins size={18} color="#d97706" /> CG Coins Wallet
              </h2>
              <button className="modal-close btn btn-ghost btn-sm" onClick={() => setShowWalletModal(false)}>✕</button>
            </div>
            <p style={{ fontSize: 14, color: 'var(--color-text)', marginBottom: 12 }}>
              Balance: <strong>{summary.coins} CG Coins</strong> ({summary.xpEarned} XP earned)
            </p>
            <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 16 }}>
              Every 10 XP earned from Easy (+10 XP), Medium (+20 XP), and Hard (+30 XP) company problems grants 1 CG Coin toward SIET placement recognition badges.
            </p>
            <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setShowWalletModal(false)}>
              Keep Practicing
            </button>
          </div>
        </div>
      )}

      <style>{`
        .prep-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 310px;
          gap: 20px;
          align-items: start;
        }
        @media (max-width: 1024px) {
          .prep-layout { grid-template-columns: 1fr; }
        }
        .prep-main { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
        .prep-sidebar { display: flex; flex-direction: column; gap: 14px; }

        .prep-hero-card {
          padding: 24px 26px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          border: 1px solid var(--border);
        }
        .prep-hero-left { flex: 1; min-width: 0; }
        .prep-hero-title {
          font-size: 20px;
          font-weight: 800;
          margin: 0;
          color: var(--color-text);
          font-family: 'Space Grotesk', sans-serif;
        }
        .prep-hero-sub {
          font-size: 13px;
          color: var(--color-text-muted);
          margin: 0 0 18px;
        }
        .prep-hero-stats {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 18px;
          padding: 14px 18px;
          border-radius: 14px;
          background: var(--bg-input);
          border: 1px solid var(--border);
        }
        .prep-stat-ring-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .prep-ring-box {
          position: relative;
          width: 64px;
          height: 64px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .prep-ring-val {
          position: absolute;
          font-size: 13px;
          font-weight: 800;
          color: var(--color-text);
        }
        .prep-stat-item {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .prep-stat-icon {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .prep-stat-num {
          font-size: 15.5px;
          font-weight: 800;
          color: var(--color-text);
          line-height: 1.2;
        }
        .prep-stat-label {
          font-size: 11.5px;
          color: var(--color-text-muted);
          font-weight: 500;
        }
        .prep-stat-divider {
          width: 1px;
          height: 34px;
          background: var(--border);
        }
        @media (max-width: 768px) {
          .prep-hero-card { flex-direction: column; align-items: stretch; }
          .prep-monogram-box { display: none; }
          .prep-stat-divider { display: none; }
        }
        .prep-monogram-box {
          width: 110px;
          height: 110px;
          border-radius: 18px;
          background: var(--bg-hover);
          border: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 46px;
          font-weight: 800;
          color: #16a34a;
          flex-shrink: 0;
        }

        .prep-toolbar {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          align-items: center;
        }
        .prep-search-input {
          padding-left: 38px;
          height: 42px;
          width: 100%;
          border-radius: 12px;
        }
        .prep-filter-select {
          width: auto;
          min-width: 138px;
          height: 42px;
          border-radius: 12px;
        }

        .prep-companies-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
          gap: 16px;
        }
        .prep-company-card {
          padding: 20px;
          display: flex;
          flex-direction: column;
          border: 1px solid var(--border);
          transition: transform 0.18s ease, border-color 0.18s ease;
        }
        .prep-company-card:hover {
          transform: translateY(-2px);
          border-color: rgba(22, 163, 74, 0.45);
        }
        .prep-diff-pill {
          font-size: 11.5px;
          font-weight: 700;
          padding: 3px 9px;
          border-radius: 8px;
          border: 1px solid transparent;
        }
        .prep-progress-track {
          width: 100%;
          height: 6px;
          border-radius: 999px;
          background: var(--bg-hover);
          overflow: hidden;
        }
        .prep-progress-fill {
          height: 100%;
          border-radius: 999px;
          background: #16a34a;
          transition: width 0.35s ease;
        }

        .prep-side-card {
          padding: 16px 18px;
          border: 1px solid var(--border);
        }
        .prep-icon-btn {
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 1px solid var(--border);
          background: var(--bg-input);
          color: var(--color-text);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .prep-cal-weekdays, .prep-cal-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 4px;
          text-align: center;
        }
        .prep-cal-weekdays span {
          font-size: 11px;
          font-weight: 700;
          color: var(--color-text-muted);
          padding-bottom: 4px;
        }
        .prep-cal-day {
          height: 28px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          color: var(--color-text);
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .prep-cal-day.today {
          background: #16a34a;
          color: #ffffff;
          font-weight: 800;
        }
        .prep-cal-day.active {
          background: rgba(22, 163, 74, 0.2);
          color: #16a34a;
          font-weight: 800;
        }
        .prep-legend-sq {
          width: 10px;
          height: 10px;
          border-radius: 2px;
          display: inline-block;
        }
        .prep-heatmap-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 5px;
        }
        .prep-mini-stat {
          padding: 12px 8px;
          text-align: center;
          border: 1px solid var(--border);
        }
        .prep-mini-val {
          font-size: 18px;
          font-weight: 900;
          color: var(--color-text);
        }
        .prep-mini-lbl {
          font-size: 10.5px;
          color: var(--color-text-muted);
          margin-top: 2px;
          font-weight: 600;
        }
      `}</style>
    </div>
  );
}
