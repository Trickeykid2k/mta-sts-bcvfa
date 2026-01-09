import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export default function AuthCallback() {
  const navigate = useNavigate();
  const { login, setUser } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Use ref for processed flag - prevents race conditions under StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      // Extract session_id from URL fragment
      const hash = window.location.hash;
      const params = new URLSearchParams(hash.replace('#', ''));
      const sessionId = params.get('session_id');

      if (!sessionId) {
        console.error('No session_id in URL');
        navigate('/login', { replace: true });
        return;
      }

      // Exchange session_id for session_token
      const userData = await login(sessionId);

      if (userData) {
        // Clear the hash from URL
        window.history.replaceState(null, '', window.location.pathname);
        
        // Navigate to appropriate page based on user state
        if (!userData.losap_number) {
          navigate('/register', { replace: true, state: { user: userData } });
        } else if (!userData.terms_accepted) {
          navigate('/terms', { replace: true, state: { user: userData } });
        } else {
          navigate('/dashboard', { replace: true, state: { user: userData } });
        }
      } else {
        navigate('/login', { replace: true });
      }
    };

    processAuth();
  }, [login, navigate]);

  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-zinc-400 text-sm font-mono tracking-wider">AUTHENTICATING...</p>
      </div>
    </div>
  );
}
