import { showPlacementPrep } from '../../features';
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Target, Users } from 'lucide-react';
import client from '../../api/client';

const SECTION_ACCENTS = {
  'CSE-A': '#16a34a',
  'CSE-B': '#0284c7',
  'CSE-C': '#7c3aed',
  'CSE-D': '#d97706',
  'CSE-E': '#dc2626',
};

function pdfPortraitForStudent(student) {
  const registration = /^714025104\d{3}$/.test(student.reg_no || '')
    ? student.reg_no
    : /^25CSE\d{3}$/.test(student.roll_no || '')
      ? `714025104${student.roll_no.slice(-3)}`
      : null;
  return registration ? `/student-photos/${registration}.jpg` : null;
}

function LearnerCard({ student }) {
  const [imgFailed, setImgFailed] = useState(false);
  const photoSrc = student.photoUrl;
  const hasRenderablePhoto =
    !imgFailed &&
    typeof photoSrc === 'string' &&
    (photoSrc.startsWith('http') || photoSrc.startsWith('data:') || photoSrc.startsWith('/student-photos/') || photoSrc.startsWith('/uploads/'));

  const initials = (student.name || 'S')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const accent = SECTION_ACCENTS[student.class] || '#16a34a';

  return (
    <Link
      to={student.userId ? `/profile/${student.userId}` : '/leaderboard?tab=cgpa'}
      className="lm-card"
      title={`${student.name} (${student.rollNo} · ${student.class})`}
    >
      <div className="lm-card-top">
        <span className="lm-inst-tag">SIET · CSE</span>
        <span className="lm-sec-tag" style={{ color: accent, borderColor: `${accent}44`, backgroundColor: `${accent}14` }}>
          {student.class || 'CSE'}
        </span>
      </div>

      <div className="lm-avatar-ring" style={{ borderColor: `${accent}40` }}>
        {hasRenderablePhoto ? (
          <img
            src={photoSrc}
            alt={student.name}
            className="lm-avatar-img"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div
            className="lm-avatar-fallback"
            style={{
              background: `linear-gradient(145deg, ${accent}22, ${accent}48)`,
              color: accent,
            }}
          >
            {initials}
          </div>
        )}
      </div>

      <div className="lm-name">{student.name}</div>
      <div className="lm-meta">
        <span>{student.rollNo}</span>
        {student.cgpa ? <span className="lm-cgpa">· CGPA {Number(student.cgpa).toFixed(2)}</span> : null}
      </div>
    </Link>
  );
}

export default function LearnersPhotoMarquee({ totalStudents = 311 }) {
  const [learners, setLearners] = useState([]);

  useEffect(() => {
    Promise.all([
      client.get('/leaderboard/cgpa?limit=60').catch(() => ({ data: { students: [] } })),
      client.get('/leaderboard?limit=30').catch(() => ({ data: [] })),
    ]).then(([cgpaRes, achRes]) => {
      const cgpaList = Array.isArray(cgpaRes.data?.students) ? cgpaRes.data.students : [];
      const achList = Array.isArray(achRes.data) ? achRes.data : [];

      const byRoll = new Map();
      for (const a of achList) {
        const key = a.roll_no || a.id;
        if (!key) continue;
        byRoll.set(key, {
          userId: a.id,
          name: a.name,
          rollNo: a.roll_no,
          class: a.class || 'CSE',
          photoUrl: a.avatar_url || pdfPortraitForStudent(a),
          cgpa: null,
        });
      }

      for (const s of cgpaList) {
        const key = s.roll_no || s.name;
        if (!key) continue;
        const existing = byRoll.get(key);
        const signed = typeof s.photo_url === 'string' && s.photo_url.startsWith('http') ? s.photo_url : null;
        const pdfPortrait = pdfPortraitForStudent(s);
        if (existing) {
          existing.userId = existing.userId || s.user_id || null;
          existing.cgpa = existing.cgpa || s.cgpa;
          existing.photoUrl = existing.photoUrl || signed || pdfPortrait;
        } else {
          byRoll.set(key, {
            userId: s.user_id || null,
            name: s.name,
            rollNo: s.roll_no,
            class: s.class || 'CSE',
            photoUrl: signed || pdfPortrait,
            cgpa: s.cgpa,
          });
        }
      }

      setLearners([...byRoll.values()].slice(0, 28));
    });
  }, []);

  const repeated = useMemo(() => {
    if (learners.length === 0) return [];
    let pool = [...learners];
    while (pool.length < 12) {
      pool = [...pool, ...learners];
    }
    return [...pool, ...pool];
  }, [learners]);

  if (repeated.length === 0) return null;

  const displayCount = totalStudents >= 300 ? '300+' : `${totalStudents || 300}+`;

  return (
    <section className="lp-section lm-wrapper" aria-label="300+ CSE Learners">
      <div className="container">
        <div className="lm-shell card">
          <div className="lm-header">
            <div>
              <h2 className="lm-title">
                <span className="lm-count">{displayCount}</span> Learners
              </h2>
              <p className="lm-sub">
                have excelled across academics, competitive coding, and campus OD events on SIET Inceptron
              </p>
            </div>

            <div className="lm-quick-links">
              <Link to="/od" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CalendarCheck size={15} /> OD &amp; Team Events
              </Link>
              {showPlacementPrep && <Link to="/placement-prep" className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Target size={15} /> Placement Prep
              </Link>}
              <Link to="/leaderboard?tab=cgpa" className="btn btn-ghost btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Users size={15} /> All {totalStudents || 311}
              </Link>
            </div>
          </div>

          <div className="lm-viewport">
            <div className="lm-track">
              {repeated.map((st, idx) => (
                <LearnerCard key={`${st.rollNo}-${idx}`} student={st} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .lm-wrapper {
          padding: 40px 0 28px !important;
        }
        .lm-shell {
          padding: 26px 24px 28px;
          border-radius: 22px;
          border: 1.5px solid var(--border);
          background: var(--bg-card);
          box-shadow: var(--shadow-card);
          overflow: hidden;
        }
        .lm-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          margin-bottom: 22px;
        }
        .lm-title {
          font-size: clamp(22px, 2.5vw, 28px);
          font-weight: 900;
          color: var(--color-text);
          margin: 0;
          line-height: 1.2;
        }
        .lm-count {
          color: #16a34a;
        }
        .lm-sub {
          font-size: 13.5px;
          color: var(--color-text-muted);
          margin: 4px 0 0;
        }
        .lm-quick-links {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }
        .lm-viewport {
          position: relative;
          overflow: hidden;
          padding: 6px 0;
        }
        .lm-viewport::before,
        .lm-viewport::after {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          width: 48px;
          z-index: 2;
          pointer-events: none;
        }
        .lm-viewport::before {
          left: 0;
          background: linear-gradient(to right, var(--bg-card), transparent);
        }
        .lm-viewport::after {
          right: 0;
          background: linear-gradient(to left, var(--bg-card), transparent);
        }
        .lm-track {
          display: flex;
          gap: 14px;
          width: max-content;
          animation: lmScrollLeft 58s linear infinite;
        }
        .lm-viewport:hover .lm-track {
          animation-play-state: paused;
        }
        @keyframes lmScrollLeft {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .lm-card {
          width: 174px;
          flex-shrink: 0;
          padding: 14px 12px 15px;
          border-radius: 16px;
          background: rgba(22, 163, 74, 0.06);
          border: 1px solid rgba(22, 163, 74, 0.18);
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          text-decoration: none;
          transition: transform 0.18s ease, box-shadow 0.18s ease;
        }
        .lm-card:hover {
          transform: translateY(-3px);
          box-shadow: var(--shadow-md);
          border-color: #16a34a;
        }
        .lm-card-top {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }
        .lm-inst-tag {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.05em;
          color: var(--color-text-muted);
        }
        .lm-sec-tag {
          font-size: 9.5px;
          font-weight: 800;
          padding: 2px 7px;
          border-radius: 999px;
          border: 1px solid;
        }
        .lm-avatar-ring {
          width: 84px;
          height: 84px;
          border-radius: 999px;
          padding: 3px;
          background: var(--bg-card);
          border: 2px solid;
          margin-bottom: 12px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .lm-avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 999px;
        }
        .lm-avatar-fallback {
          width: 100%;
          height: 100%;
          border-radius: 999px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          font-weight: 900;
          letter-spacing: 0.04em;
        }
        .lm-name {
          font-size: 13px;
          font-weight: 800;
          color: var(--color-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }
        .lm-meta {
          font-size: 11px;
          color: var(--color-text-muted);
          margin-top: 3px;
        }
        .lm-cgpa {
          color: #16a34a;
          font-weight: 700;
        }
      `}</style>
    </section>
  );
}
