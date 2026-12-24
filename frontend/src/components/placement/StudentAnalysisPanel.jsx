import { useState, useMemo } from 'react';
import {
  Sparkles, CheckCircle2, Circle, BarChart3, Target, TrendingUp, AlertCircle, Activity
} from 'lucide-react';
import {
  DIFF_STYLE, TIER_BADGE, CircularRing, DifficultyDonut,
  EfficiencySpiderSvg, SkillsRadarSvg, ConnectedPlatformsStrip
} from './PrepCharts';

/**
 * Reusable Deep Analytics Panel (Placement Analysis + Coding Analysis + Profile History & Monthly Chart)
 * Rendered for both Student Analysis tab AND Faculty Advisor / HOD Individual Student Inspector.
 */
export default function StudentDeepAnalysisPanel({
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
      {/* Header + 3 Sub-Tabs */}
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

          <div className="prep-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <h3 className="prep-title-md">Coding DNA</h3>
              <span className="prep-badge" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)' }}>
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
                    <div style={{ fontSize: 26, fontWeight: 900, color: m.pct >= 45 ? 'var(--accent-text)' : '#ef4444' }}>{m.pct}%</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)' }}>{m.label}</div>
                    <div className="prep-progress-track" style={{ height: 5 }}>
                      <div className="prep-progress-fill" style={{ width: `${m.pct}%`, backgroundColor: m.pct >= 45 ? 'var(--accent-text)' : '#ef4444' }} />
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
                        <button type="button" onClick={() => onToggleProblem(item)} className="prep-check-btn" title="Mark solved" />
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
                    <span className="prep-badge" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)', flexShrink: 0 }}>
                      +{item.xp} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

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
                      backgroundColor: radarStatus === st ? 'var(--accent-text)' : 'var(--bg-input)',
                      color: radarStatus === st ? '#ffffff' : 'var(--color-text-muted)',
                      borderColor: radarStatus === st ? 'var(--accent-text)' : 'var(--border)',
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
                    borderColor: c.ready ? 'var(--accent-border-strong)' : 'var(--border)',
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
                        backgroundColor: c.ready ? 'var(--accent-soft-2)' : 'rgba(239,68,68,0.12)',
                        color: c.ready ? 'var(--accent-text)' : '#ef4444',
                      }}
                    >
                      {c.ready ? 'Ready ✓' : 'Not Ready'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 }}>
                    <span style={{ fontSize: 20, fontWeight: 800, color: c.ready ? 'var(--accent-text)' : '#ef4444' }}>{c.pct}%</span>
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>SCORE <strong style={{ color: 'var(--color-text)' }}>{c.score}</strong></span>
                  </div>

                  <div className="prep-progress-track" style={{ height: 6 }}>
                    <div className="prep-progress-fill" style={{ width: `${c.pct}%`, backgroundColor: c.ready ? 'var(--accent-text)' : '#ef4444' }} />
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
              <div style={{ fontSize: 11, color: 'var(--accent-text)', marginTop: 6 }}>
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
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent-text)', marginTop: 4 }}>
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
                    { label: 'Easy', val: coding.easySolved || 0, color: 'var(--accent-dark)' },
                    { label: 'Medium', val: coding.medSolved || 0, color: 'var(--accent-text)' },
                    { label: 'Hard', val: coding.hardSolved || 0, color: 'var(--accent-light)' },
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
                <span className="prep-badge" style={{ backgroundColor: 'var(--accent-soft-2)', color: 'var(--accent-text)' }}>SPIDER RADAR</span>
              </div>
              <EfficiencySpiderSvg efficiency={coding.performanceEfficiency || []} />
            </div>
          </div>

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
                          <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)' }}>+{h.xp} pts</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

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
                          backgroundColor: val > 0 ? 'var(--accent-text)' : 'var(--bg-hover)',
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
