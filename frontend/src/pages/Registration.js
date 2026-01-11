import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Shield, ChevronRight } from 'lucide-react';

export default function Registration() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [credentialConfig, setCredentialConfig] = useState(null);

  const [formData, setFormData] = useState({
    losap_number: '',
    phone: '',
    company_ids: [],
    credentials: {
      ems: [],
      fire: [],
      specialty: [],
      driver: [],
      officer: [],
    },
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [companiesRes, credentialsRes] = await Promise.all([
        fetch(`${API}/companies`, { credentials: 'include' }),
        fetch(`${API}/credentials/config`, { credentials: 'include' }),
      ]);

      if (companiesRes.ok) {
        const data = await companiesRes.json();
        setCompanies(data);
      }

      if (credentialsRes.ok) {
        const data = await credentialsRes.json();
        setCredentialConfig(data);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.losap_number || !formData.phone) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (formData.company_ids.length === 0) {
      toast.error('Please select at least one station number');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...formData,
          device_info: navigator.userAgent,
        }),
      });

      if (response.ok) {
        const updatedUser = await response.json();
        updateUser(updatedUser);
        toast.success('Registration completed');
        navigate('/terms', { replace: true });
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Registration failed');
      }
    } catch (error) {
      toast.error('Failed to complete registration');
    } finally {
      setLoading(false);
    }
  };

  const toggleCredential = (category, credential) => {
    setFormData((prev) => {
      const current = prev.credentials[category];
      const updated = current.includes(credential)
        ? current.filter((c) => c !== credential)
        : [...current, credential];
      
      return {
        ...prev,
        credentials: {
          ...prev.credentials,
          [category]: updated,
        },
      };
    });
  };

  const toggleCompany = (companyId) => {
    setFormData((prev) => {
      const updated = prev.company_ids.includes(companyId)
        ? prev.company_ids.filter((id) => id !== companyId)
        : [...prev.company_ids, companyId];
      return { ...prev, company_ids: updated };
    });
  };

  const credentialCategories = [
    { key: 'ems', label: 'EMS', color: 'credential-ems' },
    { key: 'fire', label: 'Fire', color: 'credential-fire' },
    { key: 'specialty', label: 'Specialty', color: 'credential-specialty' },
    { key: 'driver', label: 'Driver', color: 'credential-driver' },
    { key: 'officer', label: 'Officer', color: 'credential-officer' },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 rounded-sm bg-red-600 flex items-center justify-center">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-heading font-bold text-white">Complete Registration</h1>
            <p className="text-zinc-400 text-sm">Welcome, {user?.name}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Personal Info */}
          <div className="control-card p-6">
            <h2 className="text-lg font-heading font-bold text-white mb-4">Personal Information</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-label mb-2 block">LOSAP Number *</Label>
                <Input
                  data-testid="losap-input"
                  value={formData.losap_number}
                  onChange={(e) => setFormData({ ...formData, losap_number: e.target.value })}
                  placeholder="Enter LOSAP number"
                  className="bg-zinc-950 border-zinc-800 focus:border-red-500/50 rounded-sm font-mono"
                />
              </div>
              
              <div>
                <Label className="text-label mb-2 block">Phone Number *</Label>
                <Input
                  data-testid="phone-input"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="(410) 555-0123"
                  className="bg-zinc-950 border-zinc-800 focus:border-red-500/50 rounded-sm font-mono"
                />
              </div>
            </div>
          </div>

          {/* Station Number Selection */}
          <div className="control-card p-6">
            <h2 className="text-lg font-heading font-bold text-white mb-4">Station Number Affiliation *</h2>
            <p className="text-zinc-400 text-sm mb-4">Select all station numbers you are affiliated with</p>
            
            {companies.length === 0 ? (
              <p className="text-zinc-500 text-sm italic">No station numbers available. Contact an administrator.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {companies.map((company) => (
                  <label
                    key={company.company_id}
                    className={`flex items-center gap-3 p-3 rounded-sm cursor-pointer transition-all ${
                      formData.company_ids.includes(company.company_id)
                        ? 'bg-red-500/20 border border-red-500/40'
                        : 'bg-zinc-900/50 border border-white/5 hover:border-white/10'
                    }`}
                  >
                    <Checkbox
                      checked={formData.company_ids.includes(company.company_id)}
                      onCheckedChange={() => toggleCompany(company.company_id)}
                      className="border-zinc-600 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
                    />
                    <span className="text-sm text-zinc-300">{company.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Credentials */}
          <div className="control-card p-6">
            <h2 className="text-lg font-heading font-bold text-white mb-4">Credential Levels</h2>
            <p className="text-zinc-400 text-sm mb-6">Select all certifications and qualifications that apply</p>
            
            {credentialConfig && (
              <div className="credential-grid">
                {credentialCategories.map((category) => (
                  <div key={category.key} className="space-y-3">
                    <h3 className={`text-label ${category.color} inline-block px-2 py-1 rounded-sm border`}>
                      {category.label}
                    </h3>
                    <div className="space-y-2">
                      {credentialConfig[category.key]?.map((credential) => (
                        <label
                          key={credential}
                          className={`flex items-center gap-2 p-2 rounded-sm cursor-pointer transition-all ${
                            formData.credentials[category.key].includes(credential)
                              ? `${category.color}`
                              : 'bg-zinc-900/30 hover:bg-zinc-900/50'
                          }`}
                        >
                          <Checkbox
                            checked={formData.credentials[category.key].includes(credential)}
                            onCheckedChange={() => toggleCredential(category.key, credential)}
                            className="border-zinc-600 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
                          />
                          <span className="text-sm text-zinc-300">{credential}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="flex justify-end">
            <Button
              type="submit"
              data-testid="register-submit-btn"
              disabled={loading}
              className="bg-red-600 hover:bg-red-700 text-white font-bold uppercase tracking-wider rounded-sm btn-primary-glow px-8"
            >
              {loading ? 'Saving...' : 'Continue'}
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
