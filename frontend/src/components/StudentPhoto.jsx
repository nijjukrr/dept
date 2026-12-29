import { useEffect, useState } from 'react';

import client from '../api/client';

export default function StudentPhoto({ student, className = '', style, fallback }) {
  const direct = student?.avatarUrl || student?.avatar_url || student?.photo_url;
  const roll = student?.rollNo || student?.roll_no || (/^714025104[0-9]{3}$/.test(student?.reg_no) ? '25CSE' + student.reg_no.slice(-3) : '');
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    if (direct || !roll) return;
    const controller = new AbortController();
    let url;
    client.get('/academics/photo/' + encodeURIComponent(roll) + '?image=true', {
      signal: controller.signal, responseType: 'blob', headers: { Accept: 'image/*' }
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(data);
      setPhoto({ roll, url });
    }).catch(() => {});
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [roll, direct]);
  const src = direct || (photo?.roll === roll && photo?.url);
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
