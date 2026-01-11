import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

// Pages
import LoginPage from "@/pages/LoginPage";
import SignupPage from "@/pages/SignupPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import AuthCallback from "@/pages/AuthCallback";
import Dashboard from "@/pages/Dashboard";
import Registration from "@/pages/Registration";
import TermsAcceptance from "@/pages/TermsAcceptance";
import StationView from "@/pages/StationView";
import AdminPanel from "@/pages/AdminPanel";
import GlobalAdminPanel from "@/pages/GlobalAdminPanel";
import PassOnLogs from "@/pages/PassOnLogs";
import Notifications from "@/pages/Notifications";
import TVDisplay from "@/pages/TVDisplay";
import Profile from "@/pages/Profile";

// Context
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { WebSocketProvider } from "@/context/WebSocketContext";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

// Protected Route Component
function ProtectedRoute({ children }) {
  const { user, loading, checkAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [checked, setChecked] = useState(location.state?.user ? true : false);

  useEffect(() => {
    // Skip if user data passed from AuthCallback
    if (location.state?.user) {
      return;
    }

    const verifyAuth = async () => {
      const isAuthenticated = await checkAuth();
      if (!isAuthenticated) {
        navigate('/login', { replace: true });
      }
      setChecked(true);
    };

    verifyAuth();
  }, [checkAuth, navigate, location.state?.user]);

  if (loading || !checked) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-zinc-400 text-sm font-mono">AUTHENTICATING...</p>
        </div>
      </div>
    );
  }

  // Check if user needs to complete registration (skip for LOSAP-registered users)
  if (user && !user.losap_number && !user.password_hash && location.pathname !== '/register') {
    navigate('/register', { replace: true });
    return null;
  }

  // Check if user needs to accept terms
  if (user && user.losap_number && !user.terms_accepted && location.pathname !== '/terms') {
    navigate('/terms', { replace: true });
    return null;
  }

  return children;
}

// App Router with session_id detection
function AppRouter() {
  const location = useLocation();

  // CRITICAL: Check URL fragment for session_id SYNCHRONOUSLY during render
  // useEffect runs AFTER first render - too late for this check
  // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/tv/:stationId" element={<TVDisplay />} />
      <Route
        path="/register"
        element={
          <ProtectedRoute>
            <Registration />
          </ProtectedRoute>
        }
      />
      <Route
        path="/terms"
        element={
          <ProtectedRoute>
            <TermsAcceptance />
          </ProtectedRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/station/:stationId"
        element={
          <ProtectedRoute>
            <StationView />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminPanel />
          </ProtectedRoute>
        }
      />
      <Route
        path="/global-admin"
        element={
          <ProtectedRoute>
            <GlobalAdminPanel />
          </ProtectedRoute>
        }
      />
      <Route
        path="/pass-on-logs"
        element={
          <ProtectedRoute>
            <PassOnLogs />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <Notifications />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WebSocketProvider>
          <AppRouter />
          <Toaster 
            position="top-right" 
            toastOptions={{
              style: {
                background: '#18181b',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#fafafa',
              },
            }}
          />
        </WebSocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
