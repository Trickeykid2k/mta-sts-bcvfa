import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Building2, Users, Truck, MapPin, Plus, Trash2, 
  Shield, Ban, CheckCircle, Settings, Radio
} from 'lucide-react';

export default function AdminPanel() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('companies');
  const [companies, setCompanies] = useState([]);
  const [battalions, setBattalions] = useState([]);
  const [zones, setZones] = useState([]);
  const [stations, setStations] = useState([]);
  const [apparatus, setApparatus] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [newCompany, setNewCompany] = useState({ name: '', battalion_id: '', zone_id: '' });
  const [newBattalion, setNewBattalion] = useState('');
  const [newZone, setNewZone] = useState({ name: '', battalion_id: '' });
  const [newStation, setNewStation] = useState({ name: '', company_id: '', battalion_id: '', zone_id: '' });
  const [newApparatus, setNewApparatus] = useState({ name: '', apparatus_type: '', station_id: '', company_id: '', max_positions: 4 });

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    try {
      const [compRes, batRes, zoneRes, staRes, appRes, usersRes] = await Promise.all([
        fetch(`${API}/companies`, { credentials: 'include' }),
        fetch(`${API}/battalions`, { credentials: 'include' }),
        fetch(`${API}/zones`, { credentials: 'include' }),
        fetch(`${API}/stations`, { credentials: 'include' }),
        fetch(`${API}/apparatus`, { credentials: 'include' }),
        fetch(`${API}/users`, { credentials: 'include' }).catch(() => ({ ok: false })),
      ]);

      if (compRes.ok) setCompanies(await compRes.json());
      if (batRes.ok) setBattalions(await batRes.json());
      if (zoneRes.ok) setZones(await zoneRes.json());
      if (staRes.ok) setStations(await staRes.json());
      if (appRes.ok) setApparatus(await appRes.json());
      if (usersRes.ok) setUsers(await usersRes.json());
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Company functions
  const createCompany = async () => {
    if (!newCompany.name) return toast.error('Company name required');
    try {
      const response = await fetch(`${API}/companies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newCompany),
      });
      if (response.ok) {
        toast.success('Station number created');
        setNewCompany({ name: '', battalion_id: '', zone_id: '' });
        fetchAllData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to create station number');
      }
    } catch (error) {
      toast.error('Failed to create station number');
    }
  };

  const deleteCompany = async (companyId) => {
    if (!confirm('Delete this station number?')) return;
    try {
      const response = await fetch(`${API}/companies/${companyId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (response.ok) {
        toast.success('Station number deleted');
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to delete station number');
    }
  };

  // Battalion functions
  const createBattalion = async () => {
    if (!newBattalion) return toast.error('Battalion name required');
    try {
      const response = await fetch(`${API}/battalions?name=${encodeURIComponent(newBattalion)}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.ok) {
        toast.success('Battalion created');
        setNewBattalion('');
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to create battalion');
    }
  };

  // Zone functions
  const createZone = async () => {
    if (!newZone.name || !newZone.battalion_id) return toast.error('Zone name and battalion required');
    try {
      const response = await fetch(`${API}/zones?name=${encodeURIComponent(newZone.name)}&battalion_id=${newZone.battalion_id}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.ok) {
        toast.success('Zone created');
        setNewZone({ name: '', battalion_id: '' });
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to create zone');
    }
  };

  // Station functions
  const createStation = async () => {
    if (!newStation.name || !newStation.company_id) return toast.error('Station name and station number required');
    try {
      const response = await fetch(`${API}/stations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newStation),
      });
      if (response.ok) {
        toast.success('Station created');
        setNewStation({ name: '', company_id: '', battalion_id: '', zone_id: '' });
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to create station');
    }
  };

  // Apparatus functions
  const createApparatus = async () => {
    if (!newApparatus.name || !newApparatus.station_id || !newApparatus.company_id) {
      return toast.error('Name, station, and station number required');
    }
    try {
      const response = await fetch(`${API}/apparatus`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newApparatus),
      });
      if (response.ok) {
        toast.success('Apparatus created');
        setNewApparatus({ name: '', apparatus_type: '', station_id: '', company_id: '', max_positions: 4 });
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to create apparatus');
    }
  };

  // User functions
  const updateUserLevel = async (userId, level) => {
    try {
      const response = await fetch(`${API}/users/${userId}/admin-level?level=${level}`, {
        method: 'PUT',
        credentials: 'include',
      });
      if (response.ok) {
        toast.success('User level updated');
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to update user');
    }
  };

  const suspendUser = async (userId, suspend) => {
    try {
      const response = await fetch(`${API}/users/${userId}/suspend?suspend=${suspend}`, {
        method: 'PUT',
        credentials: 'include',
      });
      if (response.ok) {
        toast.success(suspend ? 'User suspended' : 'User reactivated');
        fetchAllData();
      }
    } catch (error) {
      toast.error('Failed to update user');
    }
  };

  const isCountyAdmin = user?.admin_level === 'county_wide';

  return (
    <Layout>
      <div className="space-y-6" data-testid="admin-panel">
        <div>
          <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
            Admin Panel
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Manage station numbers, stations, apparatus, and users
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-zinc-900 border border-zinc-800">
            <TabsTrigger value="companies" className="data-[state=active]:bg-red-600">
              <Building2 className="w-4 h-4 mr-2" />
              Station Numbers
            </TabsTrigger>
            <TabsTrigger value="structure" className="data-[state=active]:bg-red-600">
              <MapPin className="w-4 h-4 mr-2" />
              Structure
            </TabsTrigger>
            <TabsTrigger value="apparatus" className="data-[state=active]:bg-red-600">
              <Truck className="w-4 h-4 mr-2" />
              Apparatus
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-red-600">
              <Users className="w-4 h-4 mr-2" />
              Users
            </TabsTrigger>
          </TabsList>

          {/* Station Numbers Tab */}
          <TabsContent value="companies" className="space-y-4">
            {isCountyAdmin && (
              <div className="control-card p-4">
                <h3 className="text-label mb-3">Add Station Number</h3>
                <div className="flex flex-wrap gap-3">
                  <Input
                    placeholder="Station number"
                    value={newCompany.name}
                    onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                    className="bg-zinc-950 border-zinc-800 w-48"
                    data-testid="company-name-input"
                  />
                  <Select
                    value={newCompany.battalion_id}
                    onValueChange={(value) => setNewCompany({ ...newCompany, battalion_id: value })}
                  >
                    <SelectTrigger className="w-40 bg-zinc-950 border-zinc-800">
                      <SelectValue placeholder="Battalion" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-zinc-800">
                      {battalions.map((bat) => (
                        <SelectItem key={bat.battalion_id} value={bat.battalion_id}>{bat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={createCompany} className="bg-red-600 hover:bg-red-700" data-testid="create-company-btn">
                    <Plus className="w-4 h-4 mr-1" /> Add
                  </Button>
                </div>
              </div>
            )}

            <div className="control-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Station Number</th>
                    <th>Battalion</th>
                    <th>Zone</th>
                    {isCountyAdmin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {companies.map((comp) => (
                    <tr key={comp.company_id}>
                      <td className="font-medium text-white">{comp.name}</td>
                      <td>{battalions.find(b => b.battalion_id === comp.battalion_id)?.name || '-'}</td>
                      <td>{zones.find(z => z.zone_id === comp.zone_id)?.name || '-'}</td>
                      {isCountyAdmin && (
                        <td>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteCompany(comp.company_id)}
                            className="text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* Structure Tab (Battalions, Zones, Stations) */}
          <TabsContent value="structure" className="space-y-6">
            {/* Battalions */}
            <div className="control-card p-4">
              <h3 className="text-lg font-heading font-bold text-white mb-4">Battalions</h3>
              {isCountyAdmin && (
                <div className="flex gap-3 mb-4">
                  <Input
                    placeholder="Battalion name (e.g., West, Central, East)"
                    value={newBattalion}
                    onChange={(e) => setNewBattalion(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 flex-1"
                    data-testid="battalion-name-input"
                  />
                  <Button onClick={createBattalion} className="bg-red-600 hover:bg-red-700" data-testid="create-battalion-btn">
                    <Plus className="w-4 h-4 mr-1" /> Add
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {battalions.map((bat) => (
                  <Badge key={bat.battalion_id} className="bg-blue-500/20 text-blue-400 border-blue-500/30">
                    {bat.name}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Zones */}
            <div className="control-card p-4">
              <h3 className="text-lg font-heading font-bold text-white mb-4">Zones</h3>
              {isCountyAdmin && (
                <div className="flex gap-3 mb-4">
                  <Input
                    placeholder="Zone name"
                    value={newZone.name}
                    onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
                    className="bg-zinc-950 border-zinc-800 w-40"
                    data-testid="zone-name-input"
                  />
                  <Select
                    value={newZone.battalion_id}
                    onValueChange={(value) => setNewZone({ ...newZone, battalion_id: value })}
                  >
                    <SelectTrigger className="w-40 bg-zinc-950 border-zinc-800">
                      <SelectValue placeholder="Battalion" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-zinc-800">
                      {battalions.map((bat) => (
                        <SelectItem key={bat.battalion_id} value={bat.battalion_id}>{bat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={createZone} className="bg-red-600 hover:bg-red-700" data-testid="create-zone-btn">
                    <Plus className="w-4 h-4 mr-1" /> Add
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {zones.map((zone) => (
                  <Badge key={zone.zone_id} className="bg-purple-500/20 text-purple-400 border-purple-500/30">
                    {zone.name} ({battalions.find(b => b.battalion_id === zone.battalion_id)?.name})
                  </Badge>
                ))}
              </div>
            </div>

            {/* Stations */}
            <div className="control-card p-4">
              <h3 className="text-lg font-heading font-bold text-white mb-4">Stations</h3>
              <div className="flex flex-wrap gap-3 mb-4">
                <Select
                  value={newStation.company_id}
                  onValueChange={(value) => setNewStation({ ...newStation, company_id: value })}
                >
                  <SelectTrigger className="w-40 bg-zinc-950 border-zinc-800">
                    <SelectValue placeholder="Station Number" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-800">
                    {companies.map((comp) => (
                      <SelectItem key={comp.company_id} value={comp.company_id}>{comp.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  placeholder="Station name"
                  value={newStation.name}
                  onChange={(e) => setNewStation({ ...newStation, name: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 w-40"
                  data-testid="station-name-input"
                />
                <Button onClick={createStation} className="bg-red-600 hover:bg-red-700" data-testid="create-station-btn">
                  <Plus className="w-4 h-4 mr-1" /> Add
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {stations.map((sta) => (
                  <div key={sta.station_id} className="p-3 bg-zinc-900/50 rounded-sm border border-white/5">
                    <p className="text-xs text-zinc-500">{companies.find(c => c.company_id === sta.company_id)?.name}</p>
                    <p className="font-medium text-white">{sta.name}</p>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Apparatus Tab */}
          <TabsContent value="apparatus" className="space-y-4">
            <div className="control-card p-4">
              <h3 className="text-label mb-3">Add Apparatus</h3>
              <div className="flex flex-wrap gap-3">
                <Select
                  value={newApparatus.company_id}
                  onValueChange={(value) => setNewApparatus({ ...newApparatus, company_id: value })}
                >
                  <SelectTrigger className="w-40 bg-zinc-950 border-zinc-800">
                    <SelectValue placeholder="Station Number" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-800">
                    {companies.map((comp) => (
                      <SelectItem key={comp.company_id} value={comp.company_id}>{comp.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  placeholder="Apparatus name (e.g., Engine 1)"
                  value={newApparatus.name}
                  onChange={(e) => setNewApparatus({ ...newApparatus, name: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 w-40"
                  data-testid="apparatus-name-input"
                />
                <Select
                  value={newApparatus.apparatus_type}
                  onValueChange={(value) => setNewApparatus({ ...newApparatus, apparatus_type: value })}
                >
                  <SelectTrigger className="w-32 bg-zinc-950 border-zinc-800">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-800">
                    <SelectItem value="Engine">Engine</SelectItem>
                    <SelectItem value="Truck">Truck</SelectItem>
                    <SelectItem value="Squad">Squad</SelectItem>
                    <SelectItem value="Ambulance">Ambulance</SelectItem>
                    <SelectItem value="Rescue">Rescue</SelectItem>
                    <SelectItem value="Tanker">Tanker</SelectItem>
                    <SelectItem value="Brush">Brush</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={newApparatus.station_id}
                  onValueChange={(value) => setNewApparatus({ ...newApparatus, station_id: value })}
                >
                  <SelectTrigger className="w-40 bg-zinc-950 border-zinc-800">
                    <SelectValue placeholder="Station" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-800">
                    {stations.map((sta) => (
                      <SelectItem key={sta.station_id} value={sta.station_id}>{sta.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  placeholder="Positions"
                  value={newApparatus.max_positions}
                  onChange={(e) => setNewApparatus({ ...newApparatus, max_positions: parseInt(e.target.value) || 4 })}
                  className="bg-zinc-950 border-zinc-800 w-24"
                />
                <Button onClick={createApparatus} className="bg-red-600 hover:bg-red-700" data-testid="create-apparatus-btn">
                  <Plus className="w-4 h-4 mr-1" /> Add
                </Button>
              </div>
            </div>

            <div className="control-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Apparatus</th>
                    <th>Type</th>
                    <th>Station</th>
                    <th>Status</th>
                    <th>Crew</th>
                  </tr>
                </thead>
                <tbody>
                  {apparatus.map((app) => (
                    <tr key={app.apparatus_id}>
                      <td className="font-medium text-white">{app.name}</td>
                      <td>{app.apparatus_type}</td>
                      <td>{stations.find(s => s.station_id === app.station_id)?.name}</td>
                      <td>
                        <Badge className={
                          app.status === 'on_duty' ? 'status-staffed' :
                          app.status === 'out_of_service' ? 'status-out-of-service' : 'status-unstaffed'
                        }>
                          {app.status === 'on_duty' ? 'On Duty' :
                           app.status === 'out_of_service' ? 'OOS' : 'Off Duty'}
                        </Badge>
                      </td>
                      <td className="font-mono">{app.current_crew?.length || 0}/{app.max_positions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-4">
            <div className="control-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>LOSAP</th>
                    <th>Level</th>
                    <th>Status</th>
                    {isCountyAdmin && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.user_id}>
                      <td className="font-medium text-white">{u.name}</td>
                      <td className="text-zinc-400">{u.email}</td>
                      <td className="font-mono">{u.losap_number || '-'}</td>
                      <td>
                        {isCountyAdmin ? (
                          <Select
                            value={u.admin_level}
                            onValueChange={(value) => updateUserLevel(u.user_id, value)}
                          >
                            <SelectTrigger className="w-32 bg-zinc-950 border-zinc-800 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-zinc-900 border-zinc-800">
                              <SelectItem value="county_wide">County</SelectItem>
                              <SelectItem value="district">District</SelectItem>
                              <SelectItem value="station">Station</SelectItem>
                              <SelectItem value="officer">Officer</SelectItem>
                              <SelectItem value="crew_leader">Crew Leader</SelectItem>
                              <SelectItem value="member">Member</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge className="bg-zinc-800 text-zinc-400">{u.admin_level}</Badge>
                        )}
                      </td>
                      <td>
                        {u.is_suspended ? (
                          <Badge className="bg-rose-500/20 text-rose-400">Suspended</Badge>
                        ) : (
                          <Badge className="bg-emerald-500/20 text-emerald-400">Active</Badge>
                        )}
                      </td>
                      {isCountyAdmin && (
                        <td>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => suspendUser(u.user_id, !u.is_suspended)}
                            className={u.is_suspended ? 'text-emerald-400' : 'text-rose-400'}
                          >
                            {u.is_suspended ? <CheckCircle className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
