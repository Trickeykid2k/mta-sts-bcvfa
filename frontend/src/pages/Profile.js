import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { 
  User, Mail, Phone, Hash, Shield, Building2, 
  Award, Smartphone, Clock
} from 'lucide-react';

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const [availableFromHome, setAvailableFromHome] = useState(user?.available_from_home || false);
  const [saving, setSaving] = useState(false);

  const handleAvailabilityChange = async (available) => {
    setSaving(true);
    try {
      const response = await fetch(`${API}/users/${user.user_id}/available?available=${available}`, {
        method: 'PUT',
        credentials: 'include',
      });

      if (response.ok) {
        setAvailableFromHome(available);
        updateUser({ ...user, available_from_home: available });
        toast.success(available ? 'You are now available from home' : 'Availability turned off');
      }
    } catch (error) {
      toast.error('Failed to update availability');
    } finally {
      setSaving(false);
    }
  };

  const adminLevelDisplay = {
    county_wide: { label: 'County Administrator', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
    district: { label: 'District Administrator', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    station: { label: 'Station Administrator', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    officer: { label: 'Officer', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
    crew_leader: { label: 'Crew Leader', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    member: { label: 'Member', color: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30' },
  };

  const credentialCategories = [
    { key: 'ems', label: 'EMS', color: 'credential-ems' },
    { key: 'fire', label: 'Fire', color: 'credential-fire' },
    { key: 'specialty', label: 'Specialty', color: 'credential-specialty' },
    { key: 'driver', label: 'Driver', color: 'credential-driver' },
    { key: 'officer', label: 'Officer', color: 'credential-officer' },
  ];

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl" data-testid="profile-page">
        {/* Header */}
        <div>
          <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
            Profile
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Your account information and credentials
          </p>
        </div>

        {/* Profile Card */}
        <div className="control-card p-6">
          <div className="flex items-start gap-6">
            <div className="w-20 h-20 rounded-sm bg-zinc-800 flex items-center justify-center overflow-hidden flex-shrink-0">
              {user?.picture ? (
                <img src={user.picture} alt="" className="w-full h-full object-cover" />
              ) : (
                <User className="w-10 h-10 text-zinc-400" />
              )}
            </div>

            <div className="flex-1">
              <h2 className="text-2xl font-heading font-bold text-white">{user?.name}</h2>
              <Badge className={adminLevelDisplay[user?.admin_level]?.color || ''}>
                {adminLevelDisplay[user?.admin_level]?.label || user?.admin_level}
              </Badge>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-zinc-500" />
                  <span className="text-zinc-300">{user?.email}</span>
                </div>
                {user?.phone && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-zinc-500" />
                    <span className="text-zinc-300">{user.phone}</span>
                  </div>
                )}
                {user?.losap_number && (
                  <div className="flex items-center gap-3">
                    <Hash className="w-4 h-4 text-zinc-500" />
                    <span className="text-zinc-300 font-mono">LOSAP: {user.losap_number}</span>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-zinc-500" />
                  <span className="text-zinc-300 text-sm">
                    Member since {new Date(user?.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Availability Toggle */}
        <div className="control-card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading font-bold text-white">Available from Home</h3>
              <p className="text-zinc-400 text-sm mt-1">
                Mark yourself as available to respond to calls from home
              </p>
            </div>
            <Switch
              checked={availableFromHome}
              onCheckedChange={handleAvailabilityChange}
              disabled={saving}
              data-testid="availability-toggle"
            />
          </div>
        </div>

        {/* Credentials */}
        <div className="control-card p-6">
          <h3 className="font-heading font-bold text-white mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-red-500" />
            Credentials
          </h3>

          <div className="space-y-4">
            {credentialCategories.map((category) => {
              const credentials = user?.credentials?.[category.key] || [];
              if (credentials.length === 0) return null;

              return (
                <div key={category.key}>
                  <p className="text-label mb-2">{category.label}</p>
                  <div className="flex flex-wrap gap-2">
                    {credentials.map((cred) => (
                      <Badge key={cred} className={`${category.color} border`}>
                        {cred}
                      </Badge>
                    ))}
                  </div>
                </div>
              );
            })}

            {Object.values(user?.credentials || {}).every(arr => arr.length === 0) && (
              <p className="text-zinc-500 italic">No credentials on file</p>
            )}
          </div>
        </div>

        {/* Registered Devices */}
        <div className="control-card p-6">
          <h3 className="font-heading font-bold text-white mb-4 flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-blue-500" />
            Registered Devices
          </h3>

          {user?.devices?.length > 0 ? (
            <div className="space-y-2">
              {user.devices.map((device, index) => (
                <div key={index} className="p-3 bg-zinc-900/50 rounded-sm border border-white/5">
                  <p className="text-zinc-300 text-sm truncate">{device}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-zinc-500 italic">No devices registered</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-4">
          <Button
            variant="outline"
            className="bg-zinc-800 border-zinc-700 hover:bg-zinc-700 text-white"
            onClick={() => window.location.href = '/register'}
          >
            Update Information
          </Button>
          <Button
            variant="outline"
            className="bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
            onClick={logout}
          >
            Log Out
          </Button>
        </div>
      </div>
    </Layout>
  );
}
