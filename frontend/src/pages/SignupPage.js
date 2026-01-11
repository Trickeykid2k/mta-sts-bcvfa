import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Shield, Eye, EyeOff, Loader2, ArrowLeft, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function SignupPage() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    losap_number: '',
    phone: '',
    password: '',
    confirmPassword: '',
    company_ids: []
  });
  const [error, setError] = useState('');

  useEffect(() => {
    // Fetch companies for selection (public endpoint)
    fetch(`${API}/companies/public`)
      .then(res => res.json())
      .then(data => setCompanies(data))
      .catch(err => console.error('Failed to load station numbers:', err));
  }, []);

  const toggleCompany = (companyId) => {
    setFormData(prev => ({
      ...prev,
      company_ids: prev.company_ids.includes(companyId)
        ? prev.company_ids.filter(id => id !== companyId)
        : [...prev.company_ids, companyId]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!formData.name || !formData.email || !formData.losap_number || !formData.phone || !formData.password) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    if (formData.company_ids.length === 0) {
      toast.error('Please select at least one station number');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          losap_number: formData.losap_number,
          phone: formData.phone,
          password: formData.password,
          company_ids: formData.company_ids
        })
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Account created successfully! Please log in.');
        navigate('/login');
      } else {
        setError(data.detail || 'Registration failed');
        toast.error(data.detail || 'Registration failed');
      }
    } catch (error) {
      console.error('Signup error:', error);
      toast.error('Registration failed. Please try again.');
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

      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center p-4 py-12">
        {/* Logo */}
        <div className="mb-6 flex flex-col items-center">
          <div className="w-16 h-16 rounded-sm bg-red-600 flex items-center justify-center mb-3">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-2xl font-heading font-black tracking-tighter text-white uppercase">
            BCVFA Registration
          </h1>
        </div>

        {/* Signup Card */}
        <div className="w-full max-w-lg control-card p-8">
          <Link
            to="/login"
            className="inline-flex items-center text-zinc-400 hover:text-white text-sm mb-6"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Login
          </Link>

          <h2 className="text-xl font-heading font-bold text-white mb-2">
            Create Your Account
          </h2>
          <p className="text-zinc-400 text-sm mb-6">
            Register to access the BCVFA Staffing System
          </p>

          {error && (
            <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 mt-0.5" />
              <div>
                <p className="text-rose-400 text-sm">{error}</p>
                <p className="text-zinc-500 text-xs mt-1">
                  If this is an error, contact the system administrator.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-label">Full Name *</Label>
                <Input
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 mt-1"
                  data-testid="signup-name"
                />
              </div>
              
              <div>
                <Label className="text-label">Email *</Label>
                <Input
                  type="email"
                  placeholder="john@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 mt-1"
                  data-testid="signup-email"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-label">LOSAP Number *</Label>
                <Input
                  type="text"
                  placeholder="Your LOSAP Number"
                  value={formData.losap_number}
                  onChange={(e) => setFormData({ ...formData, losap_number: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 mt-1"
                  data-testid="signup-losap"
                />
                <p className="text-zinc-500 text-xs mt-1">This will be your username</p>
              </div>
              
              <div>
                <Label className="text-label">Phone Number *</Label>
                <Input
                  type="tel"
                  placeholder="(410) 555-0123"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 mt-1"
                  data-testid="signup-phone"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-label">Password *</Label>
                <div className="relative mt-1">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Min. 8 characters"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="bg-zinc-950 border-zinc-800 pr-10"
                    data-testid="signup-password"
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
              
              <div>
                <Label className="text-label">Confirm Password *</Label>
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirm password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 mt-1"
                  data-testid="signup-confirm-password"
                />
              </div>
            </div>

            {/* Station Number Selection */}
            <div className="pt-4">
              <Label className="text-label">Station Number Affiliation *</Label>
              <p className="text-zinc-500 text-xs mb-3">Select all station numbers you are affiliated with</p>
              
              {companies.length === 0 ? (
                <p className="text-zinc-500 text-sm italic">Loading station numbers...</p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 bg-zinc-900/50 rounded-sm border border-white/5">
                  {companies.map((company) => (
                    <label
                      key={company.company_id}
                      className={`flex items-center gap-2 p-2 rounded-sm cursor-pointer transition-all ${
                        formData.company_ids.includes(company.company_id)
                          ? 'bg-red-500/20 border border-red-500/40'
                          : 'bg-zinc-900/50 border border-transparent hover:border-white/10'
                      }`}
                    >
                      <Checkbox
                        checked={formData.company_ids.includes(company.company_id)}
                        onCheckedChange={() => toggleCompany(company.company_id)}
                        className="border-zinc-600 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
                      />
                      <span className="text-xs text-zinc-300">{company.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              data-testid="signup-submit-btn"
              className="w-full bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider rounded-sm h-12 mt-6"
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                'Create Account'
              )}
            </Button>
          </form>

          <p className="text-center text-zinc-500 text-xs mt-6">
            By creating an account, you agree to receive notifications from BCVFA.
          </p>
        </div>
      </div>
    </div>
  );
}
