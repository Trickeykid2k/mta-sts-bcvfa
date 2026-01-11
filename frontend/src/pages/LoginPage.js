import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Shield, Flame, Users, Eye, EyeOff, Loader2, KeyRound, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  });
  const [resetLosap, setResetLosap] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!formData.username || !formData.password) {
      toast.error('Please enter your username and password');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok) {
        login(data.user, data.session_token);
        toast.success('Login successful!');
        navigate('/dashboard');
      } else {
        toast.error(data.detail || 'Login failed');
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error('Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (!resetLosap) {
      toast.error('Please enter your LOSAP number');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API}/auth/request-password-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ losap_number: resetLosap })
      });

      const data = await response.json();
      setResetSent(true);
      toast.success(data.message || 'If an account exists, a reset email has been sent.');
    } catch (error) {
      toast.error('Failed to request password reset');
    } finally {
      setIsLoading(false);
    }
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
          {!showForgotPassword ? (
            <>
              <div className="text-center mb-8">
                <h2 className="text-2xl font-heading font-bold text-white mb-2">
                  Baltimore County
                </h2>
                <p className="text-zinc-400">
                  Volunteer Firefighter&apos;s Association
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <Label className="text-label">Username</Label>
                  <Input
                    type="text"
                    placeholder="LOSAP Number (members) or Email (admins)"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="bg-zinc-950 border-zinc-800 mt-1"
                    data-testid="login-username"
                  />
                </div>
                
                <div>
                  <Label className="text-label">Password</Label>
                  <div className="relative mt-1">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="bg-zinc-950 border-zinc-800 pr-10"
                      data-testid="login-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  data-testid="login-submit-btn"
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider rounded-sm h-12 btn-primary-glow transition-all mt-6"
                >
                  {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    'Sign In'
                  )}
                </Button>
              </form>

              <div className="mt-6 flex flex-col gap-3">
                <button
                  onClick={() => setShowForgotPassword(true)}
                  className="text-sm text-zinc-400 hover:text-red-400 transition-colors flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  Forgot Password?
                </button>
                
                <Link
                  to="/signup"
                  className="text-sm text-zinc-400 hover:text-red-400 transition-colors flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Create Account
                </Link>
              </div>

              <p className="text-center text-zinc-500 text-xs mt-6">
                Members: Use your LOSAP number as username<br />
                Admins: Use your email address as username
              </p>
            </>
          ) : (
            <>
              <div className="text-center mb-8">
                <KeyRound className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <h2 className="text-xl font-heading font-bold text-white mb-2">
                  Password Recovery
                </h2>
                <p className="text-zinc-400 text-sm">
                  Enter your LOSAP number to receive a password reset link
                </p>
              </div>

              {!resetSent ? (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <div>
                    <Label className="text-label">LOSAP Number</Label>
                    <Input
                      type="text"
                      placeholder="Enter your LOSAP number"
                      value={resetLosap}
                      onChange={(e) => setResetLosap(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 mt-1"
                      data-testid="reset-losap"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider rounded-sm h-12 mt-4"
                  >
                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Reset Link'}
                  </Button>
                </form>
              ) : (
                <div className="text-center p-4 bg-emerald-500/10 rounded-sm border border-emerald-500/20">
                  <p className="text-emerald-400">
                    If an account exists with this LOSAP number, a password reset email has been sent to the email address on file.
                  </p>
                </div>
              )}

              <button
                onClick={() => { setShowForgotPassword(false); setResetSent(false); setResetLosap(''); }}
                className="w-full mt-4 text-sm text-zinc-400 hover:text-white transition-colors"
              >
                Back to Login
              </button>
            </>
          )}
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
            <span className="text-sm">29 Station Numbers</span>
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
