import { useEffect, useState } from 'react';

export function studentPhotoUrl(student) {
  if (!student) return null;
  if (student.avatarUrl || student.avatar_url) return student.avatarUrl || student.avatar_url;
  const reg = student.regNo || student.reg_no;
  if (/^714025104\d{3}$/.test(reg || '')) return `/student-photos/${reg}.jpg`;
  const roll = student.rollNo || student.roll_no;
  if (/^25CSE\d{3}$/.test(roll || '')) return `/student-photos/714025104${roll.slice(-3)}.jpg`;
  return null;
}

export default function StudentPhoto({ student, className = '', style, fallback }) {
  const src = studentPhotoUrl(student);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const initials = (student?.name || 'Student').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return (
    <div className={`student-photo ${className}`} style={style}>
      {src && !failed
        ? <img src={src} alt={student?.name || 'Student'} loading="lazy" onError={() => setFailed(true)} />
        : <span aria-hidden="true">{fallback || initials}</span>}
    </div>
  );
}
