import axios from 'axios';

const demoStudents = [
  { id: 'sample-1', name: 'Alex Morgan', class: 'CSE-A', batch: '2025-2029', roll_no: 'DEMO001', score: 86, achievement_count: 4 },
  { id: 'sample-2', name: 'Taylor Lee', class: 'CSE-B', batch: '2025-2029', roll_no: 'DEMO002', score: 74, achievement_count: 3 },
  { id: 'sample-3', name: 'Sam Rivera', class: 'CSE-C', batch: '2025-2029', roll_no: 'DEMO003', score: 68, achievement_count: 2 },
];

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
});

client.interceptors.request.use((config) => {
  if (sessionStorage.getItem('SIET_demo_role')) {
    config.adapter = async () => {
      const path = String(config.url || '');
      if ((config.method || 'get').toLowerCase() !== 'get') {
        const error = new Error('Demo mode is read-only.');
        error.response = { status: 403, data: { error: 'Demo mode is read-only.' } };
        throw error;
      }
      let data = { data: [], students: [], stats: {}, unread_count: 0 };
      if (path === '/leaderboard/stats') data = { totalStudents: 3, totalAchievements: 9, totalHackathonWins: 1, totalInternships: 2 };
      else if (path.startsWith('/leaderboard?') || path === '/leaderboard/top' || path === '/admin/students' || path.startsWith('/users?') || path === '/users') data = demoStudents;
      else if (path === '/admin/faculty' || path === '/achievements/recent/approved') data = [];
      else if (path === '/admin/overview-stats') data = { totalStudents: 3, totalAchievements: 9, avgScore: 76, topStudents: demoStudents };
      else if (path.startsWith('/users/')) data = demoStudents.find((student) => path.endsWith(student.id)) || null;
      else if (path.startsWith('/teams') || path.startsWith('/achievements/user/')) data = [];
      return { data, status: 200, statusText: 'OK', headers: {}, config };
    };
    return config;
  }
  const token = localStorage.getItem('SIET_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('SIET_token');
      localStorage.removeItem('SIET_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export function clearApiCache() {
  // No-op for backward compatibility
}

export default client;
