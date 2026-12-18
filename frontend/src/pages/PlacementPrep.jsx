import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, BookOpen, Star, CheckCircle2, Circle, Search,
  ChevronLeft, ChevronRight, ExternalLink, ArrowLeft, Flame,
  RefreshCw, Info, Check, Code2, Layers, Building2, Swords,
  Map as MapIcon, BarChart3, Trophy, Target, TrendingUp, AlertCircle,
  UserCheck, Users, Activity, Shield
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
  IMPROVE: { bg: 'rgba(245, 158, 11, 0.15)', color: '#d97706' },
  GROWING: { bg: 'rgba(245, 158, 11, 0.15)', color: '#d97706' },
  'NOT STARTED': { bg: 'rgba(100, 116, 139, 0.14)', color: 'var(--color-text-muted)' },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const STUDENT_TABS = [
  { id: 'problems', label: 'Problems', icon: Code2 },
  { id: 'challenges', label: 'Challenges', icon: Swords },
  { id: 'dsa', label: 'Practice DSA', icon: Layers },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'roadmaps', label: 'Roadmaps', icon: MapIcon },
  { id: 'analysis', label: 'Analysis', icon: BarChart3 },
  { id: 'board', label: 'Board', icon: Trophy },
];

const PLATFORM_META = [
  { key: 'leetcode', name: 'LeetCode', short: 'LC', color: '#FFA116', cls: 'lc' },
  { key: 'geeksforgeeks', name: 'GeeksforGeeks', short: 'GFG', color: '#16a34a', cls: 'gfg' },
  { key: 'codeforces', name: 'Codeforces', short: 'CF', color: '#3B82F6', cls: 'cf' },
  { key: 'hackerrank', name: 'HackerRank', short: 'HR', color: '#10B981', cls: 'hr' },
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
          <span style={{ fontSize: 9, fontWeight: 700, marginTop: 2, opacity: 0.88, letterSpacing: '0.04em', color: textColor }}>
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
        { label: 'Easy', val: easySolved, color: '#14532d' },
        { label: 'Medium', val: medSolved, color: '#16a34a' },
        { label: 'Hard', val: hardSolved, color: '#86efac' },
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
        <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-text-muted)' }}>
          Solved
        </span>
      </div>
    </div>
  );
}

/** 5-Axis Performance Efficiency Spider / Radar Chart (Consistency, Analytical, Quality, Performance, Correctness) */
function EfficiencySpiderSvg({ efficiency = [], size = 280 }) {
  const items = efficiency.length
    ? efficiency
    : [
        { axis: 'Consistency', value: 0 },
        { axis: 'Analytical', value: 0 },
        { axis: 'Quality', value: 0 },
        { axis: 'Performance', value: 0 },
        { axis: 'Correctness', value: 0 },
      ];
  const count = items.length;
  const cx = 145;
  const cy = 128;
  const maxR = 82;

  const angleFor = (idx) => (Math.PI * 2 * idx) / count - Math.PI / 2;
  const pointAt = (idx, ratio) => {
    const a = angleFor(idx);
    return [cx + Math.cos(a) * maxR * ratio, cy + Math.sin(a) * maxR * ratio];
  };

  const rings = [0.35, 0.68, 1];
  const dataPoints = items.map((item, i) => pointAt(i, Math.max(0.05, Math.min(1, (item.value || 0) / 100))));
  const polyPoints = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 290 256" style={{ width: '100%', maxWidth: size, margin: '0 auto', display: 'block' }}>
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
          />
        );
      })}
      {Array.from({ length: count }, (_, i) => {
        const [x2, y2] = pointAt(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--border-strong)" strokeWidth="1" />;
      })}

      {/* Scale numbers along vertical Consistency axis matching spider screenshot */}
      <text x={cx + 4} y={cy - 2} fontSize="9" fontWeight="700" fill="var(--color-text-muted)">0</text>
      <text x={cx + 4} y={cy - maxR * 0.35} fontSize="9" fontWeight="700" fill="var(--color-text-muted)">35</text>
      <text x={cx + 4} y={cy - maxR + 6} fontSize="9" fontWeight="700" fill="var(--color-text-muted)">100</text>

      <polygon points={polyPoints} fill="rgba(22, 163, 74, 0.24)" stroke="#16a34a" strokeWidth="2.2" />
      {dataPoints.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4" fill="#16a34a" stroke="#ffffff" strokeWidth="1.5" />
      ))}

      {items.map((item, i) => {
        const [lx, ly] = pointAt(i, 1.24);
        return (
          <text
            key={item.axis}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontWeight="700"
            fill="var(--color-text)"
          >
            {item.axis}
          </text>
        );
      })}
    </svg>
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
    <svg viewBox="0 0 260 245" style={{ width: '100%', maxWidth: 250, margin: '0 auto', display: 'block' }}>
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

function PlatformLinksRow({ problem }) {
  const links = problem?.platformLinks || {
    leetcode: problem?.url,
    geeksforgeeks: `https://www.geeksforgeeks.org/explore?search=${encodeURIComponent(problem?.title || '')}`,
    codeforces: 'https://codeforces.com/problemset',
    hackerrank: 'https://www.hackerrank.com/domains/algorithms',
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
      <a href={links.leetcode} target="_blank" rel="noopener noreferrer" className="prep-plat-link lc" title="Solve on LeetCode">
        LeetCode <ExternalLink size={10} />
      </a>
      <a href={links.geeksforgeeks} target="_blank" rel="noopener noreferrer" className="prep-plat-link gfg" title="Practice on GeeksforGeeks">
        GFG <ExternalLink size={10} />
      </a>
      <a href={links.codeforces} target="_blank" rel="noopener noreferrer" className="prep-plat-link cf" title="Practice topic on Codeforces">
        CF <ExternalLink size={10} />
      </a>
      <a href={links.hackerrank} target="_blank" rel="noopener noreferrer" className="prep-plat-link hr" title="Practice topic on HackerRank">
        HR <ExternalLink size={10} />
      </a>
    </div>
  );
}

function ConnectedPlatformsStrip({ connectedPlatforms, isStaffView = false }) {
  return (
    <div className="prep-grid-4">
      {PLATFORM_META.map((pm) => {
        const info = connectedPlatforms?.[pm.key];
        const isConn = Boolean(info?.connected);
        const solvedVal = info?.solvedProblems ?? ((info?.easySolved || 0) + (info?.mediumSolved || 0) + (info?.hardSolved || 0));
        return (
          <div key={pm.key} className="prep-card" style={{ padding: 14, borderColor: isConn ? `${pm.color}55` : 'var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: pm.color }}>{pm.name}</span>
              <span
                className="prep-badge"
                style={{
                  backgroundColor: isConn ? 'rgba(22,163,74,0.14)' : 'var(--bg-hover)',
                  color: isConn ? '#16a34a' : 'var(--color-text-muted)',
                  fontSize: 10,
                }}
              >
                {isConn ? 'Connected' : 'Not Linked'}
              </span>
            </div>
            {isConn ? (
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text)' }}>@{info.handle}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
                  Solved: <strong style={{ color: 'var(--color-text)' }}>{solvedVal}</strong> · Score: <strong>{info.totalScore || 0}</strong>
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                {isStaffView ? 'Not connected by student yet.' : (
                  <Link to="/platforms" style={{ color: '#16a34a', fontWeight: 700, textDecoration: 'none' }}>
                    Connect {pm.name} →
                  </Link>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Reusable Deep Analytics Panel (Placement Analysis + Coding Analysis + Profile History & Monthly Chart)
 * Rendered for both Student Analysis tab AND Faculty Advisor / HOD Individual Student Inspector.
 */
function StudentDeepAnalysisPanel({
  payload,
  onToggleProblem,
  onJumpToCompany,
  readOnly = false,
  studentHeader = null,
}) {
  const [subTab, setSubTab] = useState('placement'); // 'placement' | 'coding' | 'profile'
  const [radarSearch, setRadarSearch] = useState('');
  const [radarStatus, setRadarStatus] = useState('all');
  const [monthMetric, setMonthMetric] = useState('total'); // 'total' | 'xp'

  const analysis = payload?.analysis;
  const summary = payload?.summary || {};
  const coding = analysis?.codingAnalysis || {};
  const codingDna = analysis?.codingDna || {};

  const filteredRadar = useMemo(() => {
    const list = analysis?.companyRadar || [];
    return list.filter((c) => {
      if (radarSearch.trim() && !c.name.toLowerCase().includes(radarSearch.toLowerCase()) && !(c.track || '').toLowerCase().includes(radarSearch.toLowerCase())) {
        return false;
      }
      if (radarStatus === 'ready' && !c.ready) return false;
      if (radarStatus === 'not_ready' && c.ready) return false;
      return true;
    });
  }, [analysis, radarSearch, radarStatus]);

  const maxBarVal = useMemo(() => {
    const list = payload?.monthlyActivity || [];
    return Math.max(1, ...list.map((d) => d[monthMetric] || 0));
  }, [payload, monthMetric]);

  if (!analysis) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header + 3 Sub-Tabs (Placement Analysis | Coding Analysis | Profile) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="prep-title-lg">
            {studentHeader ? `${studentHeader.name} · Coding & Placement Analysis` : 'Placement & Coding Analysis'}
          </h2>
          <p className="prep-subtitle">
            {studentHeader
              ? `${studentHeader.roll_no} · ${studentHeader.reg_no} · ${studentHeader.class} (${studentHeader.batch})`
              : 'Live HireScore, 5-axis Spider efficiency, Coding DNA, Danger Zones, and 4-platform mastery.'}
          </p>
        </div>

        <div className="prep-tabs">
          <button type="button" onClick={() => setSubTab('placement')} className={`prep-tab-btn ${subTab === 'placement' ? 'active' : ''}`}>
            <Target size={14} /> <span>Placement Analysis</span>
          </button>
          <button type="button" onClick={() => setSubTab('coding')} className={`prep-tab-btn ${subTab === 'coding' ? 'active' : ''}`}>
            <BarChart3 size={14} /> <span>Coding Analysis</span>
          </button>
          <button type="button" onClick={() => setSubTab('profile')} className={`prep-tab-btn ${subTab === 'profile' ? 'active' : ''}`}>
            <Activity size={14} /> <span>Profile &amp; History</span>
          </button>
        </div>
      </div>

      {/* Connected 4 Platforms Strip */}
      <ConnectedPlatformsStrip connectedPlatforms={payload.connectedPlatforms} isStaffView={readOnly} />

      {subTab === 'placement' && (
        <>
          {/* Side-by-Side Green HireScore Round Ring + Today's Mission */}
          <div className="prep-hirescore-grid">
            <div className="prep-hirescore">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 18 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.9 }}>
                    YOUR HIRESCORE
                  </div>
                  <div style={{ fontSize: 38, fontWeight: 900, lineHeight: 1.1, marginTop: 4 }}>
                    {analysis.hireScore} <span style={{ fontSize: 18, fontWeight: 600, opacity: 0.85 }}>/ 100</span>
                  </div>
                  <div style={{ display: 'inline-flex', marginTop: 8, padding: '4px 12px', borderRadius: 999, background: 'rgba(255,255,255,0.18)', fontSize: 12, fontWeight: 700 }}>
                    {analysis.hireScore >= analysis.readyThreshold
                      ? 'Placement Ready ✓'
                      : `Not Placement Ready - Need +${analysis.needPoints} pts`}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 10, opacity: 0.92 }}>
                    Ahead of {analysis.rankPercentile}% of CSE peers · Rank #{analysis.rank} / {analysis.totalStudents}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                  <CircularRing
                    pct={analysis.hireScore}
                    size={96}
                    stroke={8}
                    trackColor="rgba(255,255,255,0.22)"
                    strokeColor="#ffffff"
                    textColor="#ffffff"
                    subtext="HIRESCORE"
                  />
                  <div className="prep-tier-grid">
                    {[
                      { label: 'FAANG', score: analysis.categoryScores?.faang || 0 },
                      { label: 'Product', score: analysis.categoryScores?.product || 0 },
                      { label: 'Service', score: analysis.categoryScores?.service || 0 },
                    ].map((tier) => (
                      <div key={tier.label} className="prep-tier-box">
                        <div style={{ fontSize: 10, opacity: 0.85 }}>{tier.label}</div>
                        <div style={{ fontSize: 14, fontWeight: 800 }}>{tier.score}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 5, opacity: 0.92 }}>
                  <span>Current: {analysis.hireScore}</span>
                  <span>Product Ready Threshold: {analysis.readyThreshold}</span>
                </div>
                <div style={{ height: 9, borderRadius: 999, background: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${analysis.hireScore}%`, borderRadius: 999, background: '#ffffff' }} />
                </div>
              </div>
            </div>

            <div className="prep-mission-card">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={15} /> Today&apos;s Mission
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.88 }}>
                    {summary.todaySolvedCount || 0} / {summary.dailyGoalTarget || 3} Goal
                  </span>
                </div>

                {(analysis.todayMission || []).length === 0 ? (
                  <p style={{ fontSize: 13, opacity: 0.95 }}>All curated sheet problems completed!</p>
                ) : (
                  analysis.todayMission.map((m) => (
                    <div key={m.id} className="prep-mission-item">
                      <div style={{ minWidth: 0 }}>
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#ffffff', fontWeight: 700, fontSize: 13, textDecoration: 'none', display: 'block' }}
                        >
                          {m.title}
                        </a>
                        <div style={{ fontSize: 11, opacity: 0.85 }}>{m.topic} · {m.difficulty}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: 'rgba(255,255,255,0.18)' }}>
                          +{m.xp} pts
                        </span>
                        {!readOnly && onToggleProblem && (
                          <button
                            type="button"
                            onClick={() => onToggleProblem(m)}
                            style={{
                              padding: '3px 8px',
                              borderRadius: 8,
                              border: '1px solid rgba(255,255,255,0.4)',
                              background: 'rgba(255,255,255,0.15)',
                              color: '#ffffff',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Done
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div style={{ textAlign: 'center', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.18)' }}>
                <div style={{ fontSize: 22, fontWeight: 900 }}>
                  {(analysis.todayMission || []).reduce((s, m) => s + m.xp, 0)} pts
                </div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', opacity: 0.85 }}>
                  POTENTIAL POINTS TODAY
                </div>
              </div>
            </div>
          </div>

          {/* Coding DNA (Accuracy, Speed, Code Quality, Consistency) */}
          <div className="prep-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <h3 className="prep-title-md">Coding DNA</h3>
              <span className="prep-badge" style={{ backgroundColor: 'rgba(22,163,74,0.14)', color: '#16a34a' }}>
                OVERALL: {codingDna.overall || 0}%
              </span>
            </div>

            <div className="prep-grid-4">
              {[
                { label: 'Accuracy', ...(codingDna.accuracy || { pct: 0, status: 'NOT STARTED' }) },
                { label: 'Speed', ...(codingDna.speed || { pct: 0, status: 'NOT STARTED' }) },
                { label: 'Code Quality', ...(codingDna.codeQuality || { pct: 0, status: 'NOT STARTED' }) },
                { label: 'Consistency', ...(codingDna.consistency || { pct: 0, status: 'NOT STARTED' }) },
              ].map((m) => {
                const tb = TIER_BADGE[m.status] || TIER_BADGE['NOT STARTED'];
                return (
                  <div key={m.label} className="prep-stat-tile" style={{ flexDirection: 'column', alignItems: 'stretch', textAlign: 'center' }}>
                    <div style={{ fontSize: 26, fontWeight: 900, color: m.pct >= 45 ? '#16a34a' : '#ef4444' }}>{m.pct}%</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)' }}>{m.label}</div>
                    <div className="prep-progress-track" style={{ height: 5 }}>
                      <div className="prep-progress-fill" style={{ width: `${m.pct}%`, backgroundColor: m.pct >= 45 ? '#16a34a' : '#ef4444' }} />
                    </div>
                    <div>
                      <span className="prep-badge" style={{ backgroundColor: tb.bg, color: tb.color, fontSize: 10 }}>
                        {m.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Danger Zones + Weekly Action Plan */}
          <div className="prep-grid-2">
            <div className="prep-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 className="prep-title-md">Danger Zones</h3>
                <span className="prep-badge" style={{ backgroundColor: 'rgba(239,68,68,0.14)', color: '#ef4444' }}>
                  {(analysis.dangerZones || []).length} CRITICAL
                </span>
              </div>
              {(analysis.dangerZones || []).length === 0 ? (
                <p className="prep-subtitle">No weak DSA zones under 50%!</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {analysis.dangerZones.map((dz) => (
                    <div key={dz.id} className="prep-stat-tile" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>{dz.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>
                          Need +{dz.needEasy} easy, +{dz.needMed} medium, +{dz.needHard} hard to clear zone
                        </div>
                      </div>
                      <span style={{ fontSize: 15, fontWeight: 800, color: '#ef4444' }}>{dz.pct}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="prep-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 className="prep-title-md">This Week&apos;s Action Plan</h3>
                <span className="prep-badge" style={{ backgroundColor: 'rgba(59,130,246,0.14)', color: '#3b82f6' }}>
                  ACTIVE WEEK
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(analysis.weeklyActionPlan || []).map((item) => (
                  <div key={item.id} className="prep-stat-tile" style={{ justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {!readOnly && onToggleProblem ? (
                        <button
                          type="button"
                          onClick={() => onToggleProblem(item)}
                          className="prep-check-btn"
                          title="Mark solved"
                        />
                      ) : (
                        <Circle size={15} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', textDecoration: 'none' }}
                        >
                          {item.title}
                        </a>
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                          {item.topic} · {item.difficulty}
                        </div>
                      </div>
                    </div>
                    <span className="prep-badge" style={{ backgroundColor: 'rgba(22,163,74,0.14)', color: '#16a34a', flexShrink: 0 }}>
                      +{item.xp} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Company Readiness Radar */}
          <div className="prep-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
              <div>
                <h3 className="prep-title-md">Company Readiness Radar</h3>
                <p className="prep-subtitle">Reach 75%+ sheet completion to unlock Placement Ready status per recruiter.</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={radarSearch}
                  onChange={(e) => setRadarSearch(e.target.value)}
                  placeholder="Search companies or role..."
                  className="prep-input"
                  style={{ width: 190, padding: '7px 11px' }}
                />
                {['all', 'ready', 'not_ready'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRadarStatus(st)}
                    className="prep-btn-secondary"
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

            <div className="prep-grid-3">
              {filteredRadar.map((c) => (
                <div
                  key={c.id}
                  onClick={() => !readOnly && onJumpToCompany && onJumpToCompany(c.id)}
                  className="prep-stat-tile"
                  style={{
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    cursor: !readOnly && onJumpToCompany ? 'pointer' : 'default',
                    borderColor: c.ready ? 'rgba(22,163,74,0.45)' : 'var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div className="prep-icon-box" style={{ width: 38, height: 38, fontSize: 12, backgroundColor: c.bgTint, color: c.color }}>
                        {c.short}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{c.track}</div>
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

                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 }}>
                    <span style={{ fontSize: 20, fontWeight: 800, color: c.ready ? '#16a34a' : '#ef4444' }}>{c.pct}%</span>
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>SCORE <strong style={{ color: 'var(--color-text)' }}>{c.score}</strong></span>
                  </div>

                  <div className="prep-progress-track" style={{ height: 6 }}>
                    <div className="prep-progress-fill" style={{ width: `${c.pct}%`, backgroundColor: c.ready ? '#16a34a' : '#ef4444' }} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-muted)' }}>
                    <span>{c.ready ? 'Target met' : `Need +${c.needPct}% to reach Ready`}</span>
                    <span>Solved {c.solvedCount} / {c.totalProblems}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {subTab === 'coding' && (
        <>
          <div className="prep-grid-4">
            <div className="prep-card">
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Problems Solved</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
                {coding.combinedTotalSolved}{' '}
                <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-muted)' }}>total</span>
              </div>
              <div style={{ fontSize: 11, color: '#16a34a', marginTop: 6 }}>
                {coding.uniqueSolvedCount}/{coding.uniqueTotalCount} Prep + {coding.externalTotalSolved} External Platforms
              </div>
            </div>

            <div className="prep-card">
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Difficulty Split (All Platforms)</div>
              <div className="prep-badge-row" style={{ marginTop: 8 }}>
                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>E {coding.easySolved}</span>
                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>M {coding.medSolved}</span>
                <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>H {coding.hardSolved}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 8 }}>
                Sheet only: {coding.sheetEasy}E / {coding.sheetMed}M / {coding.sheetHard}H
              </div>
            </div>

            <div className="prep-card">
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Department Percentile</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: '#16a34a', marginTop: 4 }}>
                Top {Math.max(1, 100 - analysis.rankPercentile)}%
              </div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                Rank #{analysis.rank} of {analysis.totalStudents} CSE students
              </div>
            </div>

            <div className="prep-card">
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Consistency Score</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
                {coding.consistencyScore}%
              </div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                Current streak: {summary.currentStreak || 0} day(s)
              </div>
            </div>
          </div>

          {/* Difficulty Distribution Round Donut + Performance Efficiency 5-Axis Spider Chart */}
          <div className="prep-grid-2">
            <div className="prep-card">
              <h3 className="prep-title-md" style={{ marginBottom: 18 }}>Difficulty Distribution</h3>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 18, margin: 'auto 0' }}>
                <DifficultyDonut
                  easySolved={coding.easySolved || 0}
                  medSolved={coding.medSolved || 0}
                  hardSolved={coding.hardSolved || 0}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 140 }}>
                  {[
                    { label: 'Easy', val: coding.easySolved || 0, color: '#14532d' },
                    { label: 'Medium', val: coding.medSolved || 0, color: '#16a34a' },
                    { label: 'Hard', val: coding.hardSolved || 0, color: '#86efac' },
                  ].map((d) => (
                    <div key={d.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--color-text)' }}>
                        <span style={{ width: 10, height: 10, borderRadius: 99, backgroundColor: d.color }} />
                        {d.val} {d.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="prep-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <h3 className="prep-title-md">Performance Efficiency</h3>
                <span className="prep-badge" style={{ backgroundColor: 'rgba(22,163,74,0.14)', color: '#16a34a' }}>SPIDER RADAR</span>
              </div>
              <EfficiencySpiderSvg efficiency={coding.performanceEfficiency || []} />
            </div>
          </div>

          {/* Skills Breakdown Radar + Bars */}
          <div className="prep-card">
            <h3 className="prep-title-md" style={{ marginBottom: 14 }}>Topic Skills Breakdown</h3>
            <div className="prep-radar-split">
              <SkillsRadarSvg skills={coding.skillsBreakdown || []} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(coding.skillsBreakdown || []).map((sk) => {
                  const tb = TIER_BADGE[sk.tier] || TIER_BADGE['NOT STARTED'];
                  return (
                    <div key={sk.name}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{sk.name}</span>
                        <span className="prep-badge" style={{ backgroundColor: tb.bg, color: tb.color, fontSize: 10 }}>{sk.tier}</span>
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

          {/* Positives & Improvements */}
          <div className="prep-grid-2">
            <div className="prep-card" style={{ borderColor: 'rgba(16,185,129,0.35)' }}>
              <h4 className="prep-title-md" style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <TrendingUp size={17} /> <span>Strengths &amp; Positives</span>
              </h4>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--color-text)' }}>
                {(coding.positives || []).map((p, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <CheckCircle2 size={15} style={{ color: '#10b981', flexShrink: 0, marginTop: 2 }} />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="prep-card" style={{ borderColor: 'rgba(245,158,11,0.35)' }}>
              <h4 className="prep-title-md" style={{ color: '#d97706', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <AlertCircle size={17} /> <span>Actionable Improvements</span>
              </h4>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--color-text)' }}>
                {(coding.improvements?.length
                  ? coding.improvements
                  : ['Great momentum — keep solving Medium & Hard problems across connected platforms!']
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

      {subTab === 'profile' && (
        <>
          {/* Progress Cards: Total Progress Ring + Easy + Medium + Hard */}
          <div className="prep-grid-4">
            <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Total Progress</div>
                <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--color-text)' }}>{coding.combinedTotalSolved}</div>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>problems solved</div>
              </div>
              <CircularRing
                pct={coding.uniqueTotalCount > 0 ? Math.round((coding.uniqueSolvedCount / coding.uniqueTotalCount) * 100) : 0}
                size={62}
                stroke={6}
              />
            </div>

            {[
              { label: 'Easy', val: coding.easySolved || 0, color: '#10b981', pts: (coding.easySolved || 0) * 10 },
              { label: 'Medium', val: coding.medSolved || 0, color: '#d97706', pts: (coding.medSolved || 0) * 20 },
              { label: 'Hard', val: coding.hardSolved || 0, color: '#ef4444', pts: (coding.hardSolved || 0) * 30 },
            ].map((b) => (
              <div key={b.label} className="prep-card">
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{b.label}</div>
                <div style={{ fontSize: 28, fontWeight: 900, color: b.color }}>{b.val}</div>
                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{b.pts} Points earned</div>
              </div>
            ))}
          </div>

          <div className="prep-analysis-split">
            {/* Practice History */}
            <div className="prep-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 className="prep-title-md">Practice History</h3>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                  {(payload?.practiceHistory || []).length} Recent
                </span>
              </div>
              {(payload?.practiceHistory || []).length === 0 ? (
                <p className="prep-subtitle">No sheet problems solved yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                  {payload.practiceHistory.map((h) => {
                    const ds = DIFF_STYLE[h.difficulty] || DIFF_STYLE.Easy;
                    return (
                      <div key={h.id} className="prep-stat-tile" style={{ justifyContent: 'space-between', padding: '10px 12px' }}>
                        <div style={{ minWidth: 0 }}>
                          <a href={h.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text)', textDecoration: 'none' }}>
                            {h.title}
                          </a>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{h.solvedDate} · {h.topic}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          <span className="prep-badge" style={{ backgroundColor: ds.bg, color: ds.color }}>{h.difficulty}</span>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#16a34a' }}>+{h.xp} pts</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 30-Day Activity Bar Chart */}
            <div className="prep-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 className="prep-title-md">30-Day Activity Chart</h3>
                  <p className="prep-subtitle">Total XP: {summary.xpEarned || 0} · Rank #{analysis.rank}</p>
                </div>
                <div className="prep-tabs" style={{ padding: 3 }}>
                  <button type="button" onClick={() => setMonthMetric('total')} className={`prep-tab-btn ${monthMetric === 'total' ? 'active' : ''}`} style={{ padding: '5px 10px', fontSize: 11 }}>
                    Solved
                  </button>
                  <button type="button" onClick={() => setMonthMetric('xp')} className={`prep-tab-btn ${monthMetric === 'xp' ? 'active' : ''}`} style={{ padding: '5px 10px', fontSize: 11 }}>
                    Points
                  </button>
                </div>
              </div>

              <div className="prep-bars-wrap">
                {(payload?.monthlyActivity || []).map((d) => {
                  const val = d[monthMetric] || 0;
                  const heightPct = val > 0 ? Math.max(10, Math.round((val / maxBarVal) * 100)) : 2;
                  return (
                    <div key={d.dateStr} className="prep-bar-col" title={`${d.dateStr}: ${d.total} solved (${d.xp} XP)`}>
                      <div
                        className="prep-bar-fill"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: val > 0 ? '#16a34a' : 'var(--bg-hover)',
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--color-text-muted)', marginTop: 8 }}>
                <span>{payload?.monthlyActivity?.[0]?.label}</span>
                <span>Easy: {coding.sheetEasy} · Medium: {coding.sheetMed} · Hard: {coding.sheetHard}</span>
                <span>Today</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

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
  const [syncingLc, setSyncingLc] = useState(false);
  const [toast, setToast] = useState(null);
  const [showGoalModal, setShowGoalModal] = useState(false);

  // ─── STAFF (ADVISOR / HOD) STATE ────────────────────────────────────────────
  const [staffOverview, setStaffOverview] = useState(null);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffClassFilter, setStaffClassFilter] = useState('all');
  const [staffReadiness, setStaffReadiness] = useState('all');
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [loadingStudentDetail, setLoadingStudentDetail] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isStaff) {
        const res = await client.get('/placement-prep/staff/overview');
        setStaffOverview(res.data);
      } else {
        const res = await client.get('/placement-prep');
        setData(res.data);
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load placement analytics.', 'error');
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

    if (activeSheet.kind === 'challenge') {
      const ch = data.challenges?.find((item) => item.id === activeSheet.id);
      if (!ch) return null;
      const earnedXp = (ch.problems || []).reduce((s, p) => (p.solved ? s + p.xp : s), 0);
      return {
        backLabel: 'Back to Challenges',
        badgeText: 'CH',
        badgeColor: '#16a34a',
        badgeBg: 'rgba(22,163,74,0.12)',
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
      return {
        backLabel: `Back to ${rm.name}`,
        badgeText: `L${lvl.number}`,
        badgeColor: '#16a34a',
        badgeBg: 'rgba(22, 163, 74, 0.12)',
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
      <div className="prep-page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 140 }}>
        <RefreshCw size={32} style={{ color: '#16a34a' }} className="spin" />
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
          <div className="prep-toast" style={{ background: toast.type === 'error' ? '#ef4444' : '#16a34a' }}>
            {toast.type === 'error' ? <Info size={16} /> : <CheckCircle2 size={16} />}
            <span>{toast.msg}</span>
          </div>
        )}

        {selectedStudentDetail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="prep-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                onClick={() => setSelectedStudentDetail(null)}
                className="prep-btn-secondary"
                style={{ fontWeight: 700 }}
              >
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
                <RefreshCw size={28} style={{ color: '#16a34a' }} className="spin" />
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
                  Track every student&apos;s HireScore, multi-platform coding profiles (LeetCode, Codeforces, GeeksforGeeks, HackerRank), and inspect their individual Spider Radar &amp; Round layouts.
                </p>
              </div>
              <button type="button" onClick={loadData} className="prep-sync-btn">
                <RefreshCw size={14} /> <span>Refresh Data</span>
              </button>
            </div>

            <div className="prep-grid-4">
              <div className="prep-stat-tile">
                <div className="prep-icon-box" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a', border: 'none' }}>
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
                <div className="prep-icon-box" style={{ backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a', border: 'none' }}>
                  <UserCheck size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Placement Ready</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#16a34a' }}>{ovSummary.readyCount || 0}</div>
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
                  {filteredStaffStudents.map((st) => (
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
                          <CircularRing pct={st.hireScore} size={44} stroke={4} strokeColor={st.ready ? '#16a34a' : '#d97706'} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: st.ready ? '#16a34a' : 'var(--color-text-muted)' }}>
                            {st.ready ? 'Ready' : 'Building'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="prep-badge" style={{ backgroundColor: st.codingDnaOverall >= 45 ? 'rgba(22,163,74,0.14)' : 'rgba(245,158,11,0.14)', color: st.codingDnaOverall >= 45 ? '#16a34a' : '#d97706' }}>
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
                        <div style={{ fontWeight: 800, color: '#16a34a' }}>{st.xpEarned} XP</div>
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
                          Spider &amp; Round View →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
        <div className="prep-toast" style={{ background: toast.type === 'error' ? '#ef4444' : '#16a34a' }}>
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
            <Code2 size={14} /> <span>All Platforms ({Object.values(data?.connectedPlatforms || {}).filter((p) => p?.connected).length}/4)</span>
          </Link>
          {data?.leetcodeHandle ? (
            <button type="button" onClick={handleSyncLeetCode} disabled={syncingLc} className="prep-sync-btn">
              <RefreshCw size={14} className={syncingLc ? 'spin' : ''} />
              <span>{syncingLc ? 'Syncing LeetCode...' : `Sync LeetCode (@${data.leetcodeHandle})`}</span>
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
                                style={{ fontSize: 14, fontWeight: 700, color: p.solved ? '#16a34a' : 'var(--color-text)', textDecoration: 'none' }}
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
                              <span style={{ fontSize: 11, fontWeight: 700, color: '#16a34a' }}>+{p.xp} XP</span>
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
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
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
                              <span style={{ fontSize: 13, fontWeight: 800, color: '#16a34a' }}>{lang.progressPct}%</span>
                            </div>

                            <div className="prep-badge-row" style={{ marginTop: 14 }}>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Easy.bg, color: DIFF_STYLE.Easy.color }}>Easy {lang.easyCount}</span>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Medium.bg, color: DIFF_STYLE.Medium.color }}>Med {lang.medCount}</span>
                              <span className="prep-badge" style={{ backgroundColor: DIFF_STYLE.Hard.bg, color: DIFF_STYLE.Hard.color }}>Hard {lang.hardCount}</span>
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
                                backgroundColor: ch.status === 'LIVE' ? 'rgba(22,163,74,0.14)' : 'var(--bg-hover)',
                                color: ch.status === 'LIVE' ? '#16a34a' : 'var(--color-text-muted)',
                              }}
                            >
                              {ch.status}
                            </span>
                            <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 600 }}>{ch.schedule}</span>
                          </div>
                          <h3 className="prep-title-md">{ch.title}</h3>
                          <p className="prep-subtitle">{ch.description}</p>
                          <div style={{ fontSize: 11, fontWeight: 700, color: '#16a34a', marginTop: 10 }}>{ch.platform}</div>

                          <div className="prep-progress-wrap">
                            <div className="prep-progress-meta">
                              <span>{ch.solvedCount} / {ch.totalProblems} Problems</span>
                              <span style={{ fontWeight: 700, color: '#16a34a' }}>{ch.totalXp} XP</span>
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
                        <Sparkles size={20} style={{ color: '#16a34a' }} />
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
                                <div className="prep-icon-box" style={{ width: 40, height: 40, backgroundColor: 'rgba(22,163,74,0.12)', color: '#16a34a', borderColor: 'rgba(22,163,74,0.25)' }}>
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
                                  <span style={{ fontWeight: 700, color: '#16a34a' }}>{topic.progressPct}%</span>
                                </div>
                                <div className="prep-progress-track">
                                  <div className="prep-progress-fill" style={{ width: `${topic.progressPct}%` }} />
                                </div>
                                <div className="prep-progress-meta" style={{ marginTop: 8, marginBottom: 0 }}>
                                  <span>{topic.solvedCount}/{topic.totalProblems} Solved</span>
                                  <span style={{ fontWeight: 700, color: '#16a34a' }}>{topic.totalXp} XP</span>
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
                        <Sparkles size={20} style={{ color: '#16a34a' }} />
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
                        <BookOpen size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.companiesPrepared || 0} / {summary.totalCompanies || 12}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Companies Prepared</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <Star size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text)' }}>{summary.xpEarned || 0}</div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Total XP</div>
                        </div>
                      </div>
                      <div className="prep-stat-tile">
                        <CheckCircle2 size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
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
                          <button type="button" onClick={() => openSheet({ kind: 'company', id: c.id })} className="prep-btn-primary" style={{ padding: '8px 14px', fontSize: 12 }}>
                            Select Company
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* TAB 5: ROADMAPS (NO CG COINS) */}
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
                                <span className="prep-badge" style={{ backgroundColor: 'rgba(22,163,74,0.13)', color: '#16a34a' }}>{rm.statusTag}</span>
                                <span style={{ fontSize: 12, fontWeight: 800, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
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
                                  <span style={{ fontWeight: 700, color: '#16a34a' }}>+{lvl.totalXp} XP</span>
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

              {/* TAB 6: ANALYSIS (Placement Analysis + Coding Analysis + Profile & History) */}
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
                        <Trophy size={20} style={{ color: '#16a34a' }} />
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
                              <td style={{ fontWeight: 800, color: row.rank <= 3 ? '#16a34a' : 'var(--color-text)' }}>#{row.rank}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <span style={{ fontWeight: 700 }}>{row.name}</span>
                                  {isMe && <span className="prep-badge" style={{ backgroundColor: '#16a34a', color: '#ffffff', fontSize: 10 }}>YOU</span>}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>{row.roll_no} · {row.reg_no}</div>
                              </td>
                              <td><span className="prep-badge" style={{ backgroundColor: 'var(--bg-hover)', color: 'var(--color-text-muted)' }}>{row.class}</span></td>
                              <td style={{ fontWeight: 700 }}>{row.problemsSolved}</td>
                              <td style={{ fontWeight: 700 }}>{row.externalSolved || 0}</td>
                              <td style={{ fontWeight: 800, color: '#16a34a' }}>{row.xpEarned} XP</td>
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

        {/* PERSISTENT RIGHT SIDEBAR (NO CG COINS) */}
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
                  if (cell.count > 0) { bg = cell.count >= 3 ? '#15803d' : '#16a34a'; color = '#ffffff'; }
                  else if (cell.isToday) { bg = '#16a34a'; color = '#ffffff'; }
                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.dateStr}: ${cell.count} problem(s)`}
                      className="prep-cal-cell"
                      style={{ backgroundColor: bg, color, outline: cell.isToday ? '2px solid rgba(22,163,74,0.35)' : undefined }}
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
                <button type="button" onClick={() => setShowGoalModal(true)} style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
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
                      backgroundColor: cell.count >= 3 ? '#15803d' : cell.count > 0 ? '#16a34a' : 'var(--bg-hover)',
                      border: cell.isToday ? '1.5px solid #16a34a' : '1px solid transparent',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* 3 Mini Stat Boxes */}
            <div className="prep-mini-stats">
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>{summary.currentStreak || 0}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Current Streak</div>
              </div>
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>{summary.longestStreak || 0}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Longest Streak</div>
              </div>
              <div className="prep-mini-stat">
                <div style={{ fontSize: 18, fontWeight: 800, color: '#16a34a' }}>{summary.combinedTotalSolved || 0}</div>
                <div style={{ fontSize: 10, color: 'var(--color-text-muted)', marginTop: 2 }}>Total Solved</div>
              </div>
            </div>

            {/* Connected Platforms Quick Summary */}
            <div className="prep-card-compact">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--color-text)' }}>Coding Platforms</span>
                <Link to="/platforms" style={{ fontSize: 11, fontWeight: 700, color: '#16a34a', textDecoration: 'none' }}>Manage</Link>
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
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#16a34a' }}>+{m.xp} XP</span>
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
