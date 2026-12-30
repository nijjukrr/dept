import { CalendarCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import client from '../api/client';

export default function AttendanceLink({ user, compact }) {
  const student = user.role === 'student';
  const [alert, setAlert] = useState('');
  useEffect(() => {
    if (!student) return;
    let alive = true;
    client
      .post('/attendance/context', {})
      .then(({ data }) => {
        const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
        const term = data.terms.find((t) => t.starts <= date && date <= t.ends);
        if (term && alive) return client.post('/attendance/history', { term: term.id, student: user.id });
      })
      .then((res) => {
        if (alive && res?.data.level >= 2)
          setAlert(res.data.risk + ' · ' + res.data.left + ' permitted absences left');
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user.id, student]);
  return (
    <>
      <Link to="/attendance" className={'btn ' + (compact ? 'btn-secondary btn-sm' : 'btn-primary btn-lg')}>
        <CalendarCheck size={17} />{' '}
        {student
          ? 'Attendance Percentage'
          : user.is_hod || user.role === 'admin'
            ? 'Attendance Management'
            : 'Attendance'}
      </Link>
      {alert && (
        <div role="alert" className="alert alert-error" style={{ width: '100%' }}>
          {alert}
        </div>
      )}
    </>
  );
}
