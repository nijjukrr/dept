import { createContext, useContext, useState, useCallback } from 'react';
import { roster } from '../api/demo';
import client from '../api/client';
import { closeMatcher } from '../career/matcherSession';

const AuthContext = createContext(null);
const demoUsers = {
  hod: { id: 'demo-hod', name: 'Demo HOD', email: 'demo-hod@local', role: 'admin', is_admin: true, is_hod: true },
  advisor: { id: 'demo-advisor', name: 'Demo Advisor', email: 'demo-advisor@local', role: 'faculty', advising_class: 'CSE-A', advising_batch: '2025-2029' },
  student: { ...roster[0], email: 'demo-student@local', role: 'student', roll_no: 'DEMO001', class: 'CSE-A' },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const demoRole = sessionStorage.getItem('SIET_demo_role');
      if (demoUsers[demoRole]) return demoUsers[demoRole];
      const saved = localStorage.getItem('SIET_user');
      const token = localStorage.getItem('SIET_token');
      if (!saved || !token) return null;
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  const login = useCallback(async (identifier, password) => {
    const { data } = await client.post('/auth/login', { email: identifier, password });
    closeMatcher();
    localStorage.setItem('SIET_token', data.token);
    localStorage.setItem('SIET_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    closeMatcher();
    sessionStorage.removeItem('SIET_demo_role');
    localStorage.removeItem('SIET_token');
    localStorage.removeItem('SIET_user');
    setUser(null);
  }, []);

  const enterDemo = useCallback((role) => {
    if (!demoUsers[role]) return;
    closeMatcher();
    localStorage.removeItem('SIET_token');
    localStorage.removeItem('SIET_user');
    sessionStorage.setItem('SIET_demo_role', role);
    // Keep the password-free student entry usable after a roster deletion exercise.
    if (role==='student' && !roster.some(s=>s.id===demoUsers.student.id)) roster.unshift({...demoUsers.student});
    setUser(demoUsers[role]);
  }, []);

  const updateUser = useCallback((changes) => {
    setUser(prev => {
      if (!prev) return prev;
      const next = { ...prev, ...changes };
      localStorage.setItem('SIET_user', JSON.stringify(next));
      return next;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data } = await client.get(`/users/${user.id}`);
      if (data?.id) {
        const merged = { ...user, ...data };
        localStorage.setItem('SIET_user', JSON.stringify(merged));
        setUser(merged);
      }
    } catch {
      // Keep current session state on transient fetch error
    }
  }, [user]);

  const updateUserStats = useCallback(({ score, achievement_count }) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        ...(score !== undefined ? { score } : {}),
        ...(achievement_count !== undefined ? { achievement_count } : {})
      };
      try {
        localStorage.setItem('SIET_user', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, enterDemo, refreshUser, updateUser, updateUserStats }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
