import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useWebSocket } from '@/context/WebSocketContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { 
  Truck, Users, Activity, Clock, ChevronRight, 
  UserPlus, UserMinus, RefreshCw, ArrowLeftRight,
  Building2, MapPin, CheckCircle, XCircle, Loader2, AlertTriangle
} from 'lucide-react';

// Cross-staffed icon component
const CrossStaffedIcon = ({ className = "" }) => (
  <div 
    className={`inline-flex items-center justify-center w-5 h-5 rounded-sm bg-yellow-400 ${className}`}
    title="Cross-Staffed"
  >
    <ArrowLeftRight className="w-3 h-3 text-black" />
  </div>
);

// Medic Unit icon - shows that this apparatus cannot be cross-staffed
const MedicUnitIcon = ({ type }) => {
  const isALS = type?.toLowerCase().includes('als') || type?.toLowerCase().includes('medic');
  return (
    <Badge className={`text-xs ${isALS ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-blue-500/20 text-blue-400 border-blue-500/30'}`}>
      {isALS ? 'ALS' : 'BLS'}
    </Badge>
  );
};

// Station Selection Modal for members
function StationSelectionModal({ user, companies, onSelect, loading }) {
  const userStations = companies.filter(c => user?.company_ids?.includes(c.company_id));
  
  if (userStations.length === 0) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-4">
        <div className="control-card p-8 max-w-md text-center">
          <AlertTriangle className="w-16 h-16 text-amber-400 mx-auto mb-4" />
          <h2 className="text-xl font-heading font-bold text-white mb-2">
            No Station Membership
          </h2>
          <p className="text-zinc-400 mb-6">
            You are not a member of any station. You must request to join a station before you can access the dashboard.
          </p>
          <p className="text-zinc-500 text-sm">
            Use the &quot;Join Station&quot; button below to request membership.
          </p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-4">
      <div className="control-card p-8 max-w-lg w-full">
        <div className="text-center mb-8">
          <Building2 className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-heading font-bold text-white mb-2">
            Select Your Station
          </h2>
          <p className="text-zinc-400">
            Choose the station you are currently at for this session
          </p>
        </div>
        
        <div className="space-y-3">
          {userStations.map((station) => (
            <button
              key={station.company_id}
              onClick={() => onSelect(station.company_id)}
              disabled={loading}
              className="w-full p-4 bg-zinc-900/50 border border-white/5 rounded-sm hover:bg-zinc-900 hover:border-red-500/30 transition-all text-left flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm bg-red-600/20 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <p className="text-white font-medium">{station.name}</p>
                  <p className="text-zinc-500 text-xs">Station {station.name}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-red-500 transition-colors" />
            </button>
          ))}
        </div>
        
        <p className="text-center text-zinc-500 text-xs mt-6">
          Changing stations will remove you from any current apparatus crews
        </p>
      </div>
    </div>
  );
}

// Join Station Dialog
function JoinStationDialog({ companies, userCompanyIds, onRequest, pendingRequests }) {
  const [open, setOpen] = useState(false);
  const [requesting, setRequesting] = useState(null);
  
  const availableStations = companies.filter(c => !userCompanyIds?.includes(c.company_id));
  
  const handleRequest = async (companyId) => {
    setRequesting(companyId);
    await onRequest(companyId);
    setRequesting(null);
  };
  
  const isPending = (companyId) => pendingRequests?.some(r => r.company_id === companyId && r.status === 'pending');
  
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-zinc-900 border-zinc-800 hover:border-red-500/50">
          <Building2 className="w-4 h-4 mr-2" />
          Join Station
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-zinc-900 border-zinc-800">
        <DialogHeader>
          <DialogTitle className="text-white">Request Station Membership</DialogTitle>
        </DialogHeader>
        
        <p className="text-zinc-400 text-sm mb-4">
          Select a station to request membership. A station officer must approve your request.
        </p>
        
        <ScrollArea className="h-[300px]">
          <div className="space-y-2">
            {availableStations.length === 0 ? (
              <p className="text-zinc-500 text-sm text-center py-4">
                You are already a member of all available stations
              </p>
            ) : (
              availableStations.map((station) => (
                <div
                  key={station.company_id}
                  className="p-3 bg-zinc-950 rounded-sm border border-white/5 flex items-center justify-between"
                >
                  <div>
                    <p className="text-white font-medium">{station.name}</p>
                  </div>
                  {isPending(station.company_id) ? (
                    <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">
                      Pending
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleRequest(station.company_id)}
                      disabled={requesting === station.company_id}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      {requesting === station.company_id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        'Request'
                      )}
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

export default function Dashboard() {
  const { user, updateUser } = useAuth();
  const { lastMessage } = useWebSocket();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [battalions, setBattalions] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [selectingStation, setSelectingStation] = useState(false);

  const isMember = user?.admin_level === 'member';
  const hasSessionStation = !!user?.current_session_station_id;
  const needsStationSelection = isMember && !hasSessionStation;

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      
      // Members only see their session station
      if (isMember && user?.current_session_station_id) {
        params.append('company_id', user.current_session_station_id);
      }

      const [overviewRes, companiesRes, battalionsRes, requestsRes] = await Promise.all([
        fetch(`${API}/staffing/overview?${params}`, { credentials: 'include' }),
        fetch(`${API}/companies`, { credentials: 'include' }),
        fetch(`${API}/battalions`, { credentials: 'include' }),
        fetch(`${API}/station-membership/requests?status=pending`, { credentials: 'include' }),
      ]);

      if (overviewRes.ok) setOverview(await overviewRes.json());
      if (companiesRes.ok) setCompanies(await companiesRes.json());
      if (battalionsRes.ok) setBattalions(await battalionsRes.json());
      if (requestsRes.ok) setPendingRequests(await requestsRes.json());
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  }, [isMember, user?.current_session_station_id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (lastMessage?.type === 'apparatus_update') {
      fetchData();
    }
  }, [lastMessage, fetchData]);

  const handleSelectStation = async (companyId) => {
    setSelectingStation(true);
    try {
      const response = await fetch(`${API}/auth/select-session-station?company_id=${companyId}`, {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        const updatedUser = await response.json();
        updateUser(updatedUser);
        toast.success('Station selected');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to select station');
      }
    } catch (error) {
      toast.error('Failed to select station');
    } finally {
      setSelectingStation(false);
    }
  };

  const handleJoinStationRequest = async (companyId) => {
    try {
      const response = await fetch(`${API}/station-membership/request?company_id=${companyId}`, {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        toast.success('Membership request submitted');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to submit request');
      }
    } catch (error) {
      toast.error('Failed to submit request');
    }
  };

  const handleJoinApparatus = async (apparatusId) => {
    try {
      const response = await fetch(`${API}/apparatus/${apparatusId}/join`, {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        toast.success('Joined apparatus crew');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to join');
      }
    } catch (error) {
      toast.error('Failed to join apparatus');
    }
  };

  const handleLeaveApparatus = async (apparatusId) => {
    try {
      const response = await fetch(`${API}/apparatus/${apparatusId}/leave`, {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        toast.success('Left apparatus crew');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to leave');
      }
    } catch (error) {
      toast.error('Failed to leave apparatus');
    }
  };

  const getStatusClass = (status, crewCount, maxPositions) => {
    if (status === 'out_of_service') return 'status-out-of-service';
    if (crewCount === 0) return 'status-unstaffed';
    if (crewCount >= maxPositions) return 'status-staffed';
    return 'status-partial';
  };

  const getStatusText = (status, crewCount, maxPositions) => {
    if (status === 'out_of_service') return 'Out of Service';
    if (crewCount === 0) return 'Off Duty';
    if (crewCount >= maxPositions) return 'Fully Staffed';
    return 'On Duty';
  };

  const isMedicUnit = (type) => {
    const t = type?.toLowerCase() || '';
    return t.includes('medic') || t.includes('ambulance') || t === 'medic_als' || t === 'medic_bls';
  };

  // Show station selection for members without a session station
  if (needsStationSelection && !loading) {
    return (
      <Layout>
        <StationSelectionModal
          user={user}
          companies={companies}
          onSelect={handleSelectStation}
          loading={selectingStation}
        />
        
        {/* Always show Join Station option */}
        <div className="fixed bottom-6 right-6">
          <JoinStationDialog
            companies={companies}
            userCompanyIds={user?.company_ids}
            onRequest={handleJoinStationRequest}
            pendingRequests={pendingRequests}
          />
        </div>
      </Layout>
    );
  }

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
            <p className="text-zinc-400 text-sm">Loading dashboard...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const currentStation = companies.find(c => c.company_id === user?.current_session_station_id);

  return (
    <Layout>
      <div className="space-y-6" data-testid="member-dashboard">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
              Staffing Dashboard
            </h1>
            {isMember && currentStation && (
              <p className="text-zinc-400 text-sm mt-1 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-red-500" />
                Session Station: <span className="text-white font-medium">{currentStation.name}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => updateUser({ ...user, current_session_station_id: null })}
                  className="text-zinc-500 hover:text-white text-xs"
                >
                  Change
                </Button>
              </p>
            )}
            {!isMember && (
              <p className="text-zinc-400 text-sm mt-1">
                Real-time apparatus and crew status
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <JoinStationDialog
              companies={companies}
              userCompanyIds={user?.company_ids}
              onRequest={handleJoinStationRequest}
              pendingRequests={pendingRequests}
            />
            
            <Button
              onClick={fetchData}
              variant="outline"
              className="bg-zinc-900 border-zinc-800"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Stats */}
        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="control-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-emerald-500/20 flex items-center justify-center">
                <Activity className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-2xl font-heading font-bold text-white">{overview.stats?.on_duty || 0}</p>
                <p className="text-xs text-zinc-500 uppercase tracking-wider">On Duty</p>
              </div>
            </div>
            <div className="control-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-zinc-500/20 flex items-center justify-center">
                <Clock className="w-5 h-5 text-zinc-500" />
              </div>
              <div>
                <p className="text-2xl font-heading font-bold text-white">{overview.stats?.off_duty || 0}</p>
                <p className="text-xs text-zinc-500 uppercase tracking-wider">Off Duty</p>
              </div>
            </div>
            <div className="control-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-blue-500/20 flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-heading font-bold text-white">{overview.stats?.total_personnel || 0}</p>
                <p className="text-xs text-zinc-500 uppercase tracking-wider">Personnel</p>
              </div>
            </div>
            <div className="control-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-red-500/20 flex items-center justify-center">
                <Truck className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <p className="text-2xl font-heading font-bold text-white">{overview.apparatus?.length || 0}</p>
                <p className="text-xs text-zinc-500 uppercase tracking-wider">Apparatus</p>
              </div>
            </div>
          </div>
        )}

        {/* Apparatus Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {overview?.apparatus?.map((app) => {
            const isOnCrew = app.current_crew?.includes(user?.user_id);
            const crewCount = app.current_crew?.length || 0;
            const statusClass = getStatusClass(app.status, crewCount, app.max_positions);
            const statusText = getStatusText(app.status, crewCount, app.max_positions);
            const isMedic = isMedicUnit(app.apparatus_type);
            
            // Check if any crew member is cross-staffed
            const crossStaffedMembers = overview.cross_staffed_members || [];
            const hasCrossStaffed = app.current_crew?.some(id => crossStaffedMembers.includes(id));

            return (
              <div
                key={app.apparatus_id}
                className={`control-card apparatus-card ${statusClass}`}
                data-testid={`apparatus-card-${app.apparatus_id}`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Truck className="w-5 h-5 text-red-500" />
                      <h3 className="font-heading font-bold text-white uppercase">{app.name}</h3>
                      {hasCrossStaffed && <CrossStaffedIcon />}
                    </div>
                    <div className="flex items-center gap-2">
                      {isMedic && <MedicUnitIcon type={app.apparatus_type} />}
                      <Badge className={`text-xs ${statusClass.replace('status-', 'badge-')}`}>
                        {statusText}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm mb-4">
                    <span className="text-zinc-400">{app.apparatus_type}</span>
                    <span className="text-zinc-300">
                      <Users className="w-4 h-4 inline mr-1" />
                      {crewCount}/{app.max_positions}
                    </span>
                  </div>

                  {/* Crew List */}
                  {crewCount > 0 && (
                    <div className="mb-4 space-y-1">
                      {app.current_crew?.map((memberId) => {
                        const member = overview.users?.find(u => u.user_id === memberId);
                        const isCrossStaffed = crossStaffedMembers.includes(memberId);
                        return (
                          <div key={memberId} className="flex items-center gap-2 text-sm text-zinc-400">
                            <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                            <span>{member?.name || 'Unknown'}</span>
                            {isCrossStaffed && <CrossStaffedIcon className="ml-1" />}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Actions */}
                  {app.status !== 'out_of_service' && (
                    <div className="flex gap-2">
                      {isOnCrew ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleLeaveApparatus(app.apparatus_id)}
                          className="flex-1 bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 border border-rose-500/30"
                          data-testid={`leave-btn-${app.apparatus_id}`}
                        >
                          <UserMinus className="w-4 h-4 mr-1" />
                          Leave
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleJoinApparatus(app.apparatus_id)}
                          disabled={crewCount >= app.max_positions}
                          className="flex-1 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 border border-emerald-500/30"
                          data-testid={`join-btn-${app.apparatus_id}`}
                        >
                          <UserPlus className="w-4 h-4 mr-1" />
                          Join
                        </Button>
                      )}
                    </div>
                  )}

                  {isMedic && (
                    <p className="text-xs text-amber-400/70 mt-2 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Medic Units cannot be cross-staffed
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {overview?.apparatus?.length === 0 && (
          <div className="control-card p-12 text-center">
            <Truck className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
            <p className="text-zinc-400">No apparatus found for this station</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
