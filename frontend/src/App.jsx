import { showPlacementPrep } from './features';
import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { UndoDeleteProvider } from './contexts/UndoDeleteContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

function lazyWithPreload(factory) {
  const Component = lazy(factory);
  Component.preload = factory;
  return Component;
}

const Login = lazyWithPreload(() => import('./pages/Login'));
const ChangePassword = lazyWithPreload(() => import('./pages/ChangePassword'));
const ActivateAccount = lazyWithPreload(() => import('./pages/ActivateAccount'));
const Landing = lazyWithPreload(() => import('./pages/Landing'));
const Profile = lazyWithPreload(() => import('./pages/Profile'));
const Leaderboard = lazyWithPreload(() => import('./pages/Leaderboard'));
const CompetitiveLeaderboard = lazyWithPreload(() => import('./pages/CompetitiveLeaderboard'));
const Teams = lazyWithPreload(() => import('./pages/Teams'));
const Admin = lazyWithPreload(() => import('./pages/Admin'));
const Approvals = lazyWithPreload(() => import('./pages/Approvals'));
const Students = lazyWithPreload(() => import('./pages/Students'));
const EditProfile = lazyWithPreload(() => import('./pages/EditProfile'));
const Timeline = lazyWithPreload(() => import('./pages/Timeline'));
const Updates = lazyWithPreload(() => import('./pages/Updates'));
const Platforms = lazyWithPreload(() => import('./pages/Platforms'));
const ThemeSettings = lazyWithPreload(() => import('./pages/ThemeSettings'));
const OdSection = lazyWithPreload(() => import('./pages/OdSection'));
const PlacementPrep = lazyWithPreload(() => import('./pages/PlacementPrep'));

const priorityPreloads = [Login, Leaderboard, Updates, OdSection, Platforms];
if (showPlacementPrep) priorityPreloads.push(PlacementPrep);
const backgroundPreloads = [Landing, Profile, Students, Teams, Admin, Approvals, EditProfile, ThemeSettings];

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

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function StaffOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  const isStaff = Boolean(user.is_admin || user.role === 'admin' || user.role === 'faculty');
  if (!isStaff) return <Navigate to="/" replace />;
  return children;
}

function StudentOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'student') return <Navigate to="/" replace />;
  return children;
}

function AppContent() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/change-password';

  if (loading) {
    return <div className="loading-screen"><div className="spinner" /></div>;
  }

  if (user?.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  return (
    <>
      {user && !isAuthPage && <Navbar />}
      <Suspense fallback={<div className="loading-screen"><div className="spinner" /></div>}>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/change-password" element={user ? (user.must_change_password ? <ChangePassword /> : <Navigate to="/" replace />) : <Navigate to="/login" replace />} />
          <Route path="/activate" element={<ActivateAccount />} />
          <Route path="/" element={<ProtectedRoute><Landing /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><Landing /></ProtectedRoute>} />
          <Route path="/timeline" element={<ProtectedRoute><Timeline /></ProtectedRoute>} />
          <Route path="/updates" element={<StudentOnlyRoute><Updates /></StudentOnlyRoute>} />
          <Route path="/demo/od/:role" element={<Navigate to="/login" replace />} />
          <Route path="/od" element={<ProtectedRoute><OdSection /></ProtectedRoute>} />
          <Route path="/od/history" element={<Navigate to="/od" replace />} />
          <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
          <Route path="/competitive-leaderboard" element={<ProtectedRoute><Navigate to="/leaderboard?tab=competitive" replace /></ProtectedRoute>} />
          <Route path="/platforms" element={<ProtectedRoute><Platforms /></ProtectedRoute>} />
          <Route path="/placement-prep" element={showPlacementPrep ? <ProtectedRoute><PlacementPrep /></ProtectedRoute> : <Navigate to="/" replace />} />
          <Route path="/teams" element={<ProtectedRoute><Teams /></ProtectedRoute>} />
          <Route path="/students" element={<StaffOnlyRoute><Students /></StaffOnlyRoute>} />
          <Route path="/profile/:id" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/edit-profile" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
          <Route path="/theme" element={<ProtectedRoute><ThemeSettings /></ProtectedRoute>} />
          <Route path="/admin" element={<StaffOnlyRoute><Admin /></StaffOnlyRoute>} />
          <Route path="/approvals" element={<StaffOnlyRoute><Navigate to="/admin?tab=approvals" replace /></StaffOnlyRoute>} />
          <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
        </Routes>
      </Suspense>
      {user && !isAuthPage && <Footer />}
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
