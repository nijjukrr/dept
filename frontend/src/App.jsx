import { showPlacementPrep } from './features';
import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { UndoDeleteProvider } from './contexts/UndoDeleteContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

import Landing from './pages/Landing';
const OdSection = lazy(() => import('./pages/OdSection'));
import Login from './pages/Login';
const Attendance = lazy(() => import('./pages/Attendance'));
const Career = lazy(() => import('./career/Career'));
const Knowledge = lazy(() => import('./pages/Knowledge'));
const ChangePassword = lazy(() => import('./pages/ChangePassword'));
const ActivateAccount = lazy(() => import('./pages/ActivateAccount'));
const Profile = lazy(() => import('./pages/Profile'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const CompetitiveLeaderboard = lazy(() => import('./pages/CompetitiveLeaderboard'));
const Teams = lazy(() => import('./pages/Teams'));
const loadAdmin = () => import('./pages/Admin');
const Admin = lazy(loadAdmin);
const Approvals = lazy(() => import('./pages/Approvals'));
const Students = lazy(() => import('./pages/Students'));
const EditProfile = lazy(() => import('./pages/EditProfile'));
const Timeline = lazy(() => import('./pages/Timeline'));
const Updates = lazy(() => import('./pages/Updates'));
const Platforms = lazy(() => import('./pages/Platforms'));
const ThemeSettings = lazy(() => import('./pages/ThemeSettings'));
const PlacementPrep = lazy(() => import('./pages/PlacementPrep'));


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
  useEffect(() => {
    if (user?.role === 'admin' || user?.role === 'faculty') {
      // Warm the dashboard bundle without fetching student or staff records.
      loadAdmin().catch(() => {});
    }
  }, [user?.role]);
  const isAuthPage = location.pathname === '/login' || location.pathname === '/change-password';

  useEffect(() => { window.scrollTo({top:0,behavior:'instant'}); },[location.pathname]);

  if (loading) {
    return <div className="loading-screen"><div className="spinner" /></div>;
  }

  if (user?.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  return (
    <>
      {user && !isAuthPage && <Navbar />}
      <div id="workspace" tabIndex={-1} className="route-view" key={location.pathname}>
      <Suspense fallback={<div className="loading-screen"><div className="spinner" />{location.pathname === '/admin' && <span role="status" style={{marginLeft:12}}>Loading dashboard...</span>}</div>}>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
          <Route path="/change-password" element={user ? (user.must_change_password ? <ChangePassword /> : <Navigate to="/" replace />) : <Navigate to="/login" replace />} />
          <Route path="/activate" element={<ActivateAccount />} />
          <Route path="/" element={<ProtectedRoute><Landing /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><Landing /></ProtectedRoute>} />
          <Route path="/attendance" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
          <Route path="/career" element={<ProtectedRoute><Career /></ProtectedRoute>} />
          <Route path="/knowledge" element={<ProtectedRoute><Knowledge /></ProtectedRoute>} />
          <Route path="/timeline" element={<ProtectedRoute><Timeline /></ProtectedRoute>} />
          <Route path="/updates" element={<StudentOnlyRoute><Updates /></StudentOnlyRoute>} />
          <Route path="/demo/od/:role" element={<Navigate to="/login" replace />} />
          <Route path="/od" element={<ProtectedRoute><OdSection /></ProtectedRoute>} />
          <Route path="/od/history" element={<Navigate to="/od" replace />} />
          <Route path="/leaderboard" element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
          <Route path="/competitive-leaderboard" element={<ProtectedRoute><Navigate to="/leaderboard?tab=competitive" replace /></ProtectedRoute>} />
          <Route path="/platforms" element={<StudentOnlyRoute><Platforms /></StudentOnlyRoute>} />
          <Route path="/placement-prep" element={showPlacementPrep ? <StudentOnlyRoute><PlacementPrep /></StudentOnlyRoute> : <Navigate to="/" replace />} />
          <Route path="/teams" element={<StudentOnlyRoute><Teams /></StudentOnlyRoute>} />
          <Route path="/students" element={<StaffOnlyRoute><Students /></StaffOnlyRoute>} />
          <Route path="/profile/:id" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/edit-profile" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
          <Route path="/theme" element={<ProtectedRoute><ThemeSettings /></ProtectedRoute>} />
          <Route path="/admin" element={<StaffOnlyRoute><Admin /></StaffOnlyRoute>} />
          <Route path="/approvals" element={<StaffOnlyRoute><Navigate to="/admin?tab=approvals" replace /></StaffOnlyRoute>} />
          <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
        </Routes>
      </Suspense>
      </div>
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
