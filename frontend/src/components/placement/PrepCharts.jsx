import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';

export const DIFF_STYLE = {
  Easy: { bg: 'rgba(16, 185, 129, 0.14)', color: '#10b981', border: 'rgba(16, 185, 129, 0.28)' },
  Medium: { bg: 'rgba(245, 158, 11, 0.14)', color: '#d97706', border: 'rgba(245, 158, 11, 0.28)' },
  Hard: { bg: 'rgba(239, 68, 68, 0.14)', color: '#ef4444', border: 'rgba(239, 68, 68, 0.28)' },
};

export const TIER_BADGE = {
  STRONG: { bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981' },
  GOOD: { bg: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' },
  IMPROVE: { bg: 'rgba(245, 158, 11, 0.15)', color: '#d97706' },
  GROWING: { bg: 'rgba(245, 158, 11, 0.15)', color: '#d97706' },
  'NOT STARTED': { bg: 'rgba(100, 116, 139, 0.14)', color: 'var(--color-text-muted)' },
};

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const PLATFORM_META = [
  { key: 'leetcode', name: 'LeetCode', short: 'LC', color: '#FFA116', cls: 'lc' },
  { key: 'geeksforgeeks', name: 'GeeksforGeeks', short: 'GFG', color: '#16a34a', cls: 'gfg' },
  { key: 'codeforces', name: 'Codeforces', short: 'CF', color: '#3B82F6', cls: 'cf' },
  { key: 'hackerrank', name: 'HackerRank', short: 'HR', color: '#10B981', cls: 'hr' },
];

export function CircularRing({
  pct = 0,
  size = 84,
  stroke = 8,
  trackColor = 'rgba(148,163,184,0.2)',
  strokeColor = 'var(--accent-primary)',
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

export function DifficultyDonut({ easySolved, medSolved, hardSolved }) {
  const total = easySolved + medSolved + hardSolved;
  const size = 160;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const segments = total > 0
    ? [
        { label: 'Easy', val: easySolved, color: '#14532d' },
        { label: 'Medium', val: medSolved, color: 'var(--accent-primary)' },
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
export function EfficiencySpiderSvg({ efficiency = [], size = 280 }) {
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
        return <polygon key={ring} points={pts} fill="none" stroke="var(--border-strong)" strokeWidth="1" />;
      })}
      {Array.from({ length: count }, (_, i) => {
        const [x2, y2] = pointAt(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--border-strong)" strokeWidth="1" />;
      })}

      <text x={cx + 4} y={cy - 2} fontSize="9" fontWeight="700" fill="var(--color-text-muted)">0</text>
      <text x={cx + 4} y={cy - maxR * 0.35} fontSize="9" fontWeight="700" fill="var(--color-text-muted)">35</text>
      <text x={cx + 4} y={cy - maxR + 6} fontSize="9" fontWeight="700" fill="var(--color-text-muted)">100</text>

      <polygon points={polyPoints} fill="var(--accent-soft-2)" stroke="var(--accent-primary)" strokeWidth="2.2" />
      {dataPoints.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4" fill="var(--accent-primary)" stroke="#ffffff" strokeWidth="1.5" />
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

export function SkillsRadarSvg({ skills = [] }) {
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
          <polygon points={polyPoints} fill="var(--accent-soft-2)" stroke="var(--accent-primary)" strokeWidth="2" />
          {dataPoints.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4" fill="var(--accent-primary)" stroke="#ffffff" strokeWidth="1.5" />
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

export function PlatformLinksRow({ problem }) {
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

export function ConnectedPlatformsStrip({ connectedPlatforms, isStaffView = false }) {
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
                  backgroundColor: isConn ? 'var(--accent-soft-2)' : 'var(--bg-hover)',
                  color: isConn ? 'var(--accent-primary)' : 'var(--color-text-muted)',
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
                  <Link to="/platforms" style={{ color: 'var(--accent-primary)', fontWeight: 700, textDecoration: 'none' }}>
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
