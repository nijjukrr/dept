import { createContext, useContext, useState, useCallback } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

const DEFAULT_PORTAL_USER = {
  id: 'local-portal',
  name: 'CSE Portal',
  role: 'admin',
  is_admin: true,
  is_hod: true,
  designation: 'HOD',
  department: 'CSE',
  must_change_password: false,
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(DEFAULT_PORTAL_USER);

  const login = useCallback(async () => DEFAULT_PORTAL_USER, []);
  const register = useCallback(async () => DEFAULT_PORTAL_USER, []);
  const logout = useCallback(() => {}, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await client.get(`/users/${user.id}`);
      if (data?.id) setUser(data);
    } catch {
      // Keep default local portal user when offline/unseeded
    }
  }, [user.id]);

  const updateUserStats = useCallback(({ score, achievement_count }) => {
    setUser(prev => ({
      ...prev,
      ...(score !== undefined ? { score } : {}),
      ...(achievement_count !== undefined ? { achievement_count } : {})
    }));
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout, refreshUser, updateUserStats }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
