import { demoStudent } from './demoStudent';
import { demoNotifications } from './demoNotifications';
import axios from 'axios';
import { demoUpdates } from './demoUpdates';

import { roster as demoStudents, demoOD } from './demo';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
});

client.interceptors.request.use((config) => {
  if (sessionStorage.getItem('SIET_demo_role')) {
    if (config.method === 'get' && config.url === '/updates') {
      config.url = '/public/opportunities';
      return config;
    }
    config.adapter = async () => {
      const path = String(config.url || '');
      if (path === '/campus-events') {
        const key = 'demo-campus-events';
        const posts = JSON.parse(sessionStorage.getItem(key) || '[]');
        const role = sessionStorage.getItem('SIET_demo_role');
        if (config.method === 'get') return {data:posts,status:200,headers:{},config};
        if (config.method === 'post' && ['advisor','hod'].includes(role)) {
          const post = {...JSON.parse(config.data),id:crypto.randomUUID(),scope:role==='hod'?'Department':'Class'};
          sessionStorage.setItem(key,JSON.stringify([post,...posts]));
          return {data:post,status:201,headers:{},config};
        }
        throw Error('Staff access required.');
      }
      if (path === '/timeline') {
        const role = sessionStorage.getItem('SIET_demo_role');
        const key = 'inceptron-demo-schedules';
        const schedules = JSON.parse(sessionStorage.getItem(key) || '{}');
        if (role === 'student' && !Object.keys(schedules).length) {
          const today = new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
          const date = offset => new Date(Date.parse(today)+offset*86400000).toISOString().slice(0,10);
          schedules.sample = {
            scope:'Sample schedule', title:'Semester IV',
            events:[
              ['Classes begin',-35], ['CIA I',-9,-5], ['CIA II',21,25],
              ['Supplementary assessments',35,37], ['Practical exams',56,60],
              ['End-semester exams',67,79]
            ].map(([title,start,end])=>({title,start:date(start),end:end && date(end)}))
          };
        }
        if (config.method === 'get') return {data:Object.values(schedules),status:200,headers:{},config};
        if (config.method === 'put' && ['advisor','hod'].includes(role)) {
          const scope = role === 'hod' ? 'Department' : 'Class';
          schedules[scope] = {...JSON.parse(config.data),scope};
          sessionStorage.setItem(key,JSON.stringify(schedules));
          return {data:schedules[scope],status:200,headers:{},config};
        }
        throw Error('Staff access required.');
      }
      const od = (await demoStudent(config)) ?? demoNotifications(config) ?? demoUpdates(config) ?? demoOD(config);
      if (od !== undefined) return { data: od, status: 200, headers: {}, config };
      if ((config.method || 'get').toLowerCase() !== 'get') {
        const error = new Error('This action is available with a college account. You can submit and review OD requests in this demo.');
        error.response = { status: 403, data: { error: 'This action is available with a college account. You can submit and review OD requests in this demo.' } };
        throw error;
      }
      let data = { data: [], students: [], stats: {}, unread_count: 0 };
      if (path === '/leaderboard/stats') data = { totalStudents: demoStudents.length, totalAchievements: 0, totalHackathonWins: 0, totalInternships: 0 };
      else if (path === '/users') {
        const params = config.params || {};
        const list = demoStudents.filter(s => (!params.class || s.class === params.class) && (!params.batch || s.batch === params.batch) && (s.name+' '+s.roll_no).toLowerCase().includes((params.search || '').toLowerCase()));
        const limit = params.limit || 25, offset = ((params.page || 1)-1)*limit;
        data = { students: list.slice(offset,offset+limit), total: list.length };
      }
      else if (path.startsWith('/leaderboard?') || path === '/admin/students' || path.startsWith('/users?') || path === '/users') data = demoStudents;
      else if (path === '/leaderboard/top' || path === '/admin/faculty' || path === '/achievements/recent/approved') data = [];
      else if (path === '/admin/overview-stats') data = { totalStudents: demoStudents.length, totalAchievements: 0, avgScore: 0, topStudents: demoStudents };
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
