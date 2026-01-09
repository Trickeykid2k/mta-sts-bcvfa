import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Shield, Flame, Users } from 'lucide-react';

export default function LoginPage() {
  const navigate = useNavigate();

  const handleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen bg-[#09090b] relative overflow-hidden">
      {/* Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-20"
        style={{ backgroundImage: 'url(https://images.pexels.com/photos/17015726/pexels-photo-17015726.jpeg)' }}
      />
      
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/80 to-transparent" />

      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center p-4">
        {/* Logo/Badge */}
        <div className="mb-8 flex flex-col items-center">
          <div className="w-24 h-24 rounded-sm bg-red-600 flex items-center justify-center mb-4 btn-primary-glow">
            <Shield className="w-14 h-14 text-white" />
          </div>
          <h1 className="text-4xl md:text-6xl font-heading font-black tracking-tighter text-white uppercase text-center">
            BCVFA
          </h1>
          <p className="text-zinc-400 text-sm font-mono tracking-[0.2em] uppercase mt-2">
            STAFFING SYSTEM
          </p>
        </div>

        {/* Login Card */}
        <div className="w-full max-w-md control-card p-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-heading font-bold text-white mb-2">
              Baltimore County
            </h2>
            <p className="text-zinc-400">
              Volunteer Firefighter&apos;s Association
            </p>
          </div>

          <Button
            onClick={handleLogin}
            data-testid="google-login-btn"
            className="w-full bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider rounded-sm h-12 btn-primary-glow transition-all"
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </Button>

          <p className="text-center text-zinc-500 text-xs mt-6">
            Use your BCVFA authorized Google account
          </p>
        </div>

        {/* Features */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl">
          <div className="flex items-center gap-3 text-zinc-400">
            <Flame className="w-5 h-5 text-red-500" />
            <span className="text-sm">Real-time Staffing</span>
          </div>
          <div className="flex items-center gap-3 text-zinc-400">
            <Users className="w-5 h-5 text-red-500" />
            <span className="text-sm">Crew Management</span>
          </div>
          <div className="flex items-center gap-3 text-zinc-400">
            <Shield className="w-5 h-5 text-red-500" />
            <span className="text-sm">29 Member Companies</span>
          </div>
        </div>

        {/* Footer */}
        <p className="mt-12 text-zinc-600 text-xs font-mono">
          © 2025 BCVFA • All Rights Reserved
        </p>
      </div>
    </div>
  );
}
