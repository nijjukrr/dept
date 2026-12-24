import { useState, useEffect } from 'react';
import client from '../api/client';
import { useTheme } from '../contexts/ThemeContext';
import CustomSelect from './CustomSelect';
import {
  Trophy, Medal, Award, Search, GraduationCap,
  BookOpen, Sparkles, User, RefreshCw, AlertCircle
} from 'lucide-react';

const BATCH_OPTIONS = ['2025-2029', '2024-2028', '2023-2027', '2022-2026'];
const CLASS_OPTIONS = ['CSE-A', 'CSE-B', 'CSE-C', 'CSE-D', 'CSE-E'];
const SEMESTER_OPTIONS = ['Semester 2', 'Semester 1'];

export default function CgpaLeaderboard() {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [batchFilter, setBatchFilter] = useState('2025-2029');
  const [classFilter, setClassFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('Semester 2');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const fetchCgpaLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (batchFilter && batchFilter !== 'all') params.append('batch', batchFilter);
      if (classFilter && classFilter !== 'all') params.append('class', classFilter);
      if (semesterFilter && semesterFilter !== 'all') {
        const semNum = semesterFilter.replace('Semester ', '');
        params.append('semester', semNum);
      }
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      params.append('page', page);
      params.append('limit', '50');

      // Try /academics/leaderboard, fallback to /leaderboard/cgpa
      let res;
      try {
        res = await client.get(`/academics/leaderboard?${params}`);
      } catch (e) {
        res = await client.get(`/leaderboard/cgpa?${params}`);
      }

      const data = res.data || {};
      const list = data.students || (Array.isArray(data) ? data : []);
      setStudents(list.map((student) => ({
        ...student,
        photo_url: /^714025104\d{3}$/.test(student.reg_no || '')
          ? `/student-photos/${student.reg_no}.jpg`
          : student.photo_url,
      })));
      setTotalPages(data.totalPages || 1);
      setTotalRecords(data.total !== undefined ? data.total : list.length);
    } catch (err) {
      console.error('Failed to load CGPA leaderboard:', err);
      setError('Unable to load CGPA academic leaderboard. Please check connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCgpaLeaderboard();
  }, [batchFilter, classFilter, semesterFilter, searchQuery, page]);

  const top3 = page === 1 && !searchQuery.trim() ? students.slice(0, 3) : [];
  const listStudents = page === 1 && !searchQuery.trim() ? students.slice(3) : students;

  return (
    <div className="animate-fadeInUp" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* FILTER CONTROLS */}
      <div
        className="card"
        style={{
          position: 'relative',
          zIndex: 10,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '14px',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          background: 'var(--bg-card, #121c16)',
          border: '1px solid var(--border, rgba(16, 185, 129, 0.2))',
          borderRadius: 'var(--radius-lg, 16px)'
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          <div style={{ minWidth: '150px' }}>
            <CustomSelect
              options={[{ value: 'all', label: 'All Batches' }, ...BATCH_OPTIONS.map(b => ({ value: b, label: b }))]}
              value={batchFilter}
              onChange={(val) => {
                setBatchFilter(val);
                setPage(1);
              }}
              placeholder="Batch"
            />
          </div>

          <div style={{ minWidth: '150px' }}>
            <CustomSelect
              options={[{ value: 'all', label: 'All Sections' }, ...CLASS_OPTIONS.map(c => ({ value: c, label: c }))]}
              value={classFilter}
              onChange={(val) => {
                setClassFilter(val);
                setPage(1);
              }}
              placeholder="Section"
            />
          </div>

          <div style={{ minWidth: '150px' }}>
            <CustomSelect
              options={[{ value: 'all', label: 'All Semesters' }, ...SEMESTER_OPTIONS.map(s => ({ value: s, label: s }))]}
              value={semesterFilter}
              onChange={(val) => {
                setSemesterFilter(val);
                setPage(1);
              }}
              placeholder="Semester"
            />
          </div>
        </div>

        {/* SEARCH BOX */}
        <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px', maxWidth: '360px' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
              pointerEvents: 'none'
            }}
          />
          <input
            type="text"
            className="form-input"
            placeholder="Search student or roll no..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            style={{
              paddingLeft: '36px',
              width: '100%',
              boxSizing: 'border-box',
              background: 'var(--bg-input)',
              color: 'var(--color-text)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-md, 10px)',
              fontSize: '14px'
            }}
          />
        </div>
      </div>

      {/* METRIC BADGE */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
          <GraduationCap size={18} style={{ color: 'var(--accent-text)' }} />
          <span>Showing <strong style={{ color: 'var(--color-text)' }}>{students.length}</strong> of <strong style={{ color: 'var(--color-text)' }}>{totalRecords}</strong> academic records</span>
        </div>
        <button
          onClick={fetchCgpaLeaderboard}
          className="btn btn-secondary btn-sm"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem' }}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* ERROR NOTICE */}
      {error && (
        <div
          className="card"
          style={{
            padding: '16px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}
        >
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      {/* LOADING STATE */}
      {loading && !students.length && (
        <div className="card" style={{ padding: '60px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 12px', color: 'var(--accent-text)' }} />
          <p>Calculating department CGPA leaderboard & ranking...</p>
        </div>
      )}

      {/* TOP 3 PODIUM */}
      {!loading && top3.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '20px',
            marginBottom: '10px'
          }}
        >
          {top3.map((s, idx) => {
            const rank = idx + 1;
            const rankColor = isLight
              ? (rank === 1 ? '#b45309' : rank === 2 ? '#475569' : '#9a3412')
              : (rank === 1 ? '#fbbf24' : rank === 2 ? '#cbd5e1' : '#f59e0b');
            const rankBorder = rank === 1 ? '#f59e0b' : rank === 2 ? '#94a3b8' : '#d97706';
            return (
              <div
                key={`${s.roll_no}-${s.semester}`}
                className="card"
                style={{
                  position: 'relative',
                  padding: '24px',
                  borderRadius: 'var(--radius-lg, 16px)',
                  background: 'var(--bg-card)',
                  border: `2px solid ${rankBorder}`,
                  boxShadow: rank === 1 ? '0 10px 30px rgba(245, 158, 11, 0.14)' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  transition: 'transform 0.2s ease',
                  overflow: 'hidden'
                }}
              >
                {/* Crown / Rank Banner */}
                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '20px',
                    background: isLight ? `${rankBorder}1f` : `${rankBorder}26`,
                    color: rankColor,
                    fontSize: '0.75rem',
                    fontWeight: 700
                  }}
                >
                  <Trophy size={14} /> #{rank}
                </div>

                {/* Photo or Avatar */}
                <div
                  style={{
                    position: 'relative',
                    width: '90px',
                    height: '90px',
                    margin: '8px auto 14px',
                    borderRadius: '50%',
                    padding: '3px',
                    background: `linear-gradient(135deg, ${rankBorder}, transparent)`,
                    boxShadow: `0 8px 20px ${rankBorder}33`
                  }}
                >
                  {s.photo_url ? (
                    <img
                      src={s.photo_url}
                      alt={s.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        background: 'var(--bg-secondary)'
                      }}
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.nextSibling.style.display = 'flex';
                      }}
                    />
                  ) : null}
                  <div
                    style={{
                      display: s.photo_url ? 'none' : 'flex',
                      width: '100%',
                      height: '100%',
                      borderRadius: '50%',
                      background: 'var(--accent-soft-2)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: rankColor,
                      fontSize: '1.5rem',
                      fontWeight: 700
                    }}
                  >
                    {s.name ? s.name.charAt(0) : <User size={32} />}
                  </div>
                </div>

                {/* Student Info */}
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-text)' }}>
                  {s.name}
                </h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
                  <span>{s.roll_no}</span>
                  {s.reg_no && s.reg_no !== s.roll_no && <span> ({s.reg_no})</span>}
                  {' '}• <span style={{ color: 'var(--accent-text)', fontWeight: 600 }}>{s.class || 'CSE'}</span>
                </div>

                {/* Scores Grid */}
                <div
                  style={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '8px',
                    padding: '12px 8px',
                    borderRadius: '12px',
                    background: 'var(--bg-hover)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>CGPA</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: rankColor }}>
                      {parseFloat(s.cgpa).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>SGPA</div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-text)' }}>
                      {s.sgpa ? parseFloat(s.sgpa).toFixed(2) : '-'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontWeight: 600 }}>Credits</div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-text)' }}>
                      {s.cumulative_credits || s.earned_credits || '-'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DETAILED RANKING TABLE */}
      {!loading && students.length > 0 && (
        <div
          className="card"
          style={{
            overflowX: 'auto',
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius-lg, 16px)',
            border: '1px solid var(--border-strong)',
            padding: 0
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr
                style={{
                  borderBottom: '1px solid var(--border)',
                  background: 'var(--bg-hover)',
                  color: 'var(--color-text-muted)'
                }}
              >
                <th style={{ padding: '14px 16px', width: '60px', textAlign: 'center' }}>Rank</th>
                <th style={{ padding: '14px 16px' }}>Student</th>
                <th style={{ padding: '14px 16px', width: '100px' }}>Section</th>
                <th style={{ padding: '14px 16px', width: '90px', textAlign: 'center' }}>SGPA</th>
                <th style={{ padding: '14px 16px', width: '100px', textAlign: 'center' }}>CGPA</th>
                <th style={{ padding: '14px 16px', width: '90px', textAlign: 'center' }}>Credits</th>
                <th style={{ padding: '14px 16px', width: '110px', textAlign: 'center' }}>Class Rank</th>
              </tr>
            </thead>
            <tbody>
              {listStudents.map((s, idx) => {
                const overallRank = s.batch_rank || (page - 1) * 50 + idx + 4;
                const isTop10 = overallRank <= 10;
                return (
                  <tr
                    key={`${s.roll_no}-${s.semester}`}
                    style={{
                      borderBottom: '1px solid var(--border)',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: 700 }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          background: isTop10 ? 'var(--accent-soft-2)' : 'transparent',
                          color: isTop10 ? 'var(--accent-text)' : 'var(--color-text-muted)'
                        }}
                      >
                        {overallRank}
                      </span>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {/* Avatar */}
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            overflow: 'hidden',
                            background: 'var(--bg-secondary)',
                            flexShrink: 0
                          }}
                        >
                          {s.photo_url ? (
                            <img
                              src={s.photo_url}
                              alt={s.name}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              onError={(e) => {
                                e.target.style.display = 'none';
                                e.target.nextSibling.style.display = 'flex';
                              }}
                            />
                          ) : null}
                          <div
                            style={{
                              display: s.photo_url ? 'none' : 'flex',
                              width: '100%',
                              height: '100%',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'var(--accent-soft-2)',
                              color: 'var(--accent-text)',
                              fontSize: '0.85rem',
                              fontWeight: 700
                            }}
                          >
                            {s.name ? s.name.charAt(0) : <User size={16} />}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>{s.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
                            {s.roll_no}{s.reg_no && s.reg_no !== s.roll_no ? ` · Reg: ${s.reg_no}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: 'var(--bg-hover)',
                          border: '1px solid var(--border)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          color: 'var(--color-text)'
                        }}
                      >
                        {s.class || 'CSE'}
                      </span>
                    </td>

                    <td style={{ padding: '14px 16px', textAlign: 'center', color: 'var(--color-text-muted)', fontWeight: 500 }}>
                      {s.sgpa ? parseFloat(s.sgpa).toFixed(2) : '-'}
                    </td>

                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: '8px',
                          background: 'var(--accent-soft-2)',
                          border: '1px solid var(--accent-border)',
                          color: 'var(--accent-text)',
                          fontWeight: 800,
                          fontSize: '0.9rem'
                        }}
                      >
                        {parseFloat(s.cgpa).toFixed(2)}
                      </span>
                    </td>

                    <td style={{ padding: '14px 16px', textAlign: 'center', color: 'var(--color-text-muted)', fontWeight: 500 }}>
                      {s.cumulative_credits || s.earned_credits || '-'}
                    </td>

                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                      {s.class_rank ? (
                        <span style={{ fontWeight: 700, color: 'var(--accent-text)' }}>#{s.class_rank}</span>
                      ) : (
                        <span style={{ color: 'var(--color-text-muted)' }}>-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* EMPTY RESULTS */}
      {!loading && students.length === 0 && (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          <Sparkles size={36} style={{ margin: '0 auto 12px', color: 'var(--accent-text)' }} />
          <h3 style={{ margin: '0 0 6px', color: 'var(--color-text)' }}>No Academic Records Found</h3>
          <p style={{ margin: 0, fontSize: '0.875rem' }}>
            No students matched your selected batch ({batchFilter}) and section ({classFilter}) filters.
          </p>
        </div>
      )}
    </div>
  );
}
