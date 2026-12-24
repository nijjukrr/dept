import { createContext, useContext, useState, useCallback } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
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
    localStorage.setItem('SIET_token', data.token);
    localStorage.setItem('SIET_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }, []);

  const loginDemo = useCallback(async (role) => {
    const { data } = await client.post('/auth/demo', { role });
    localStorage.setItem('SIET_token', data.token);
    localStorage.setItem('SIET_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('SIET_token');
    localStorage.removeItem('SIET_user');
    setUser(null);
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
    <AuthContext.Provider value={{ user, login, loginDemo, logout, refreshUser, updateUser, updateUserStats }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
