import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { UndoDeleteProvider } from './contexts/UndoDeleteContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

function lazyWithPreload(factory) {
  const Component = lazy(factory);
  Component.preload = factory;
  return Component;
}

const Landing = lazyWithPreload(() => import('./pages/Landing'));
const Profile = lazyWithPreload(() => import('./pages/Profile'));
const Leaderboard = lazyWithPreload(() => import('./pages/Leaderboard'));
const CompetitiveLeaderboard = lazyWithPreload(() => import('./pages/CompetitiveLeaderboard'));
const Teams = lazyWithPreload(() => import('./pages/Teams'));
const Admin = lazyWithPreload(() => import('./pages/Admin'));
const Approvals = lazyWithPreload(() => import('./pages/Approvals'));
const Students = lazyWithPreload(() => import('./pages/Students'));
const EditProfile = lazyWithPreload(() => import('./pages/EditProfile'));
const Updates = lazyWithPreload(() => import('./pages/Updates'));
const Platforms = lazyWithPreload(() => import('./pages/Platforms'));
const News = lazyWithPreload(() => import('./pages/News'));
const ThemeSettings = lazyWithPreload(() => import('./pages/ThemeSettings'));

const priorityPreloads = [Leaderboard, CompetitiveLeaderboard, Students, Updates, Platforms, News];
const backgroundPreloads = [Landing, Profile, Teams, Admin, Approvals, EditProfile, ThemeSettings];

function preloadRoutes(routes) {
  routes.forEach((route) => {
    if (route?.preload) route.preload();
  });
}

preloadRoutes(priorityPreloads);

if (typeof window !== 'undefined') {
  const schedule = window.requestIdleCallback || ((cb) => window.setTimeout(cb, 1500));
  schedule(() => preloadRoutes(backgroundPreloads));
}

function AppContent() {
  return (
    <>
      <Navbar />
      <Suspense fallback={<div className="p-4 text-center">Loading...</div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/dashboard" element={<Landing />} />
          <Route path="/updates" element={<Updates />} />
          <Route path="/news" element={<News />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/competitive-leaderboard" element={<Navigate to="/leaderboard?tab=competitive" replace />} />
          <Route path="/platforms" element={<Platforms />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/students" element={<Students />} />
          <Route path="/profile/:id" element={<Profile />} />
          <Route path="/edit-profile" element={<EditProfile />} />
          <Route path="/theme" element={<ThemeSettings />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/approvals" element={<Navigate to="/admin?tab=approvals" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <UndoDeleteProvider>
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        </UndoDeleteProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
