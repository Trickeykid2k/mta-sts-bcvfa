import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useWebSocket } from '@/context/WebSocketContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { 
  Truck, Users, Activity, Clock, ChevronRight, 
  UserPlus, UserMinus, Filter, RefreshCw, ArrowLeftRight
} from 'lucide-react';

// Cross-staffed icon component - yellow background with two black opposing arrows
const CrossStaffedIcon = ({ className = "" }) => (
  <div 
    className={`inline-flex items-center justify-center w-5 h-5 rounded-sm bg-yellow-400 ${className}`}
    title="Cross-Staffed"
  >
    <ArrowLeftRight className="w-3 h-3 text-black" />
  </div>
);

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lastMessage } = useWebSocket();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [battalions, setBattalions] = useState([]);
  const [filters, setFilters] = useState({
    company_id: '',
    battalion_id: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filters.company_id) params.append('company_id', filters.company_id);
      if (filters.battalion_id) params.append('battalion_id', filters.battalion_id);

      const [overviewRes, companiesRes, battalionsRes] = await Promise.all([
        fetch(`${API}/staffing/overview?${params}`, { credentials: 'include' }),
        fetch(`${API}/companies`, { credentials: 'include' }),
        fetch(`${API}/battalions`, { credentials: 'include' }),
      ]);

      if (overviewRes.ok) setOverview(await overviewRes.json());
      if (companiesRes.ok) setCompanies(await companiesRes.json());
      if (battalionsRes.ok) setBattalions(await battalionsRes.json());
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    // Handle real-time updates
    if (lastMessage?.type === 'apparatus_update') {
      fetchData();
    }
  }, [lastMessage, fetchData]);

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

  return (
    <Layout>
      <div className="space-y-6" data-testid="member-dashboard">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
              Staffing Dashboard
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Real-time apparatus and crew status
            </p>
          </div>

          <Button
            onClick={fetchData}
            variant="outline"
            className="bg-zinc-800 border-zinc-700 hover:bg-zinc-700 text-white"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Stats */}
        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="control-card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                  <Truck className="w-5 h-5 text-zinc-400" />
                </div>
                <div>
                  <p className="text-label">Total Apparatus</p>
                  <p className="text-2xl font-heading font-bold text-white">{overview.total_apparatus}</p>
                </div>
              </div>
            </div>

            <div className="control-card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm bg-emerald-500/20 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-label">On Duty</p>
                  <p className="text-2xl font-heading font-bold text-emerald-400">{overview.on_duty}</p>
                </div>
              </div>
            </div>

            <div className="control-card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm bg-rose-500/20 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-rose-400" />
                </div>
                <div>
                  <p className="text-label">Off Duty</p>
                  <p className="text-2xl font-heading font-bold text-rose-400">{overview.off_duty}</p>
                </div>
              </div>
            </div>

            <div className="control-card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm bg-blue-500/20 flex items-center justify-center">
                  <Users className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-label">Personnel</p>
                  <p className="text-2xl font-heading font-bold text-blue-400">{overview.total_personnel}</p>
                </div>
              </div>
            </div>

            {overview.cross_staffed_count > 0 && (
              <div className="control-card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-yellow-400 flex items-center justify-center">
                    <ArrowLeftRight className="w-5 h-5 text-black" />
                  </div>
                  <div>
                    <p className="text-label">Cross-Staffed</p>
                    <p className="text-2xl font-heading font-bold text-yellow-400">{overview.cross_staffed_count}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Filters */}
        <div className="control-card p-4">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
            <div className="flex items-center gap-2 text-zinc-400">
              <Filter className="w-4 h-4" />
              <span className="text-label">Filters</span>
            </div>

            <Select
              value={filters.battalion_id}
              onValueChange={(value) => setFilters({ ...filters, battalion_id: value === 'all' ? '' : value })}
            >
              <SelectTrigger className="w-[180px] bg-zinc-950 border-zinc-800" data-testid="battalion-filter">
                <SelectValue placeholder="All Battalions" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem value="all">All Battalions</SelectItem>
                {battalions.map((bat) => (
                  <SelectItem key={bat.battalion_id} value={bat.battalion_id}>
                    {bat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.company_id}
              onValueChange={(value) => setFilters({ ...filters, company_id: value === 'all' ? '' : value })}
            >
              <SelectTrigger className="w-[200px] bg-zinc-950 border-zinc-800" data-testid="company-filter">
                <SelectValue placeholder="All Station Numbers" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem value="all">All Station Numbers</SelectItem>
                {companies.map((comp) => (
                  <SelectItem key={comp.company_id} value={comp.company_id}>
                    {comp.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Apparatus Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : overview?.apparatus?.length === 0 ? (
          <div className="control-card p-12 text-center">
            <Truck className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
            <p className="text-zinc-400">No apparatus found</p>
            <p className="text-zinc-500 text-sm mt-1">Try adjusting your filters or add apparatus through the admin panel</p>
          </div>
        ) : (
          <div className="status-grid">
            {overview?.apparatus?.map((apparatus) => {
              const isOnCrew = apparatus.current_crew?.includes(user?.user_id);
              const statusClass = getStatusClass(apparatus.status, apparatus.current_crew?.length || 0, apparatus.max_positions);
              const statusText = getStatusText(apparatus.status, apparatus.current_crew?.length || 0, apparatus.max_positions);

              return (
                <div
                  key={apparatus.apparatus_id}
                  className="control-card p-4 apparatus-card"
                  data-testid={`apparatus-card-${apparatus.apparatus_id}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-heading font-bold text-white text-lg">{apparatus.name}</h3>
                        {apparatus.has_cross_staffed_member && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger>
                                <CrossStaffedIcon />
                              </TooltipTrigger>
                              <TooltipContent className="bg-zinc-800 border-zinc-700">
                                <p>Has cross-staffed member(s)</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                      </div>
                      <p className="text-zinc-500 text-xs font-mono uppercase">{apparatus.apparatus_type}</p>
                    </div>
                    <Badge className={`${statusClass} text-xs`}>
                      {statusText}
                    </Badge>
                  </div>

                  {/* Staffing Level */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-zinc-400">Staffing</span>
                      <span className="font-mono text-white">{apparatus.staffing_level}</span>
                    </div>
                    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          apparatus.current_crew?.length === 0
                            ? 'bg-rose-500'
                            : apparatus.current_crew?.length >= apparatus.max_positions
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${(apparatus.current_crew?.length / apparatus.max_positions) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Crew List */}
                  {apparatus.crew_details?.length > 0 && (
                    <div className="mb-4 space-y-1">
                      {apparatus.crew_details.map((member) => (
                        <div key={member.user_id} className="flex items-center gap-2 text-sm">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span className="text-zinc-300">{member.name}</span>
                          {member.is_cross_staffed && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <CrossStaffedIcon />
                                </TooltipTrigger>
                                <TooltipContent className="bg-zinc-800 border-zinc-700">
                                  <p>Cross-Staffed (on 2 apparatus)</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {member.user_id === apparatus.crew_leader_id && (
                            <Badge className="bg-amber-500/20 text-amber-400 text-[10px]">Lead</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  {apparatus.status !== 'out_of_service' && (
                    <div className="flex gap-2">
                      {isOnCrew ? (
                        <Button
                          onClick={() => handleLeaveApparatus(apparatus.apparatus_id)}
                          variant="outline"
                          size="sm"
                          className="flex-1 bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
                          data-testid={`leave-btn-${apparatus.apparatus_id}`}
                        >
                          <UserMinus className="w-4 h-4 mr-1" />
                          Leave
                        </Button>
                      ) : apparatus.current_crew?.length < apparatus.max_positions ? (
                        <Button
                          onClick={() => handleJoinApparatus(apparatus.apparatus_id)}
                          size="sm"
                          className="flex-1 bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                          data-testid={`join-btn-${apparatus.apparatus_id}`}
                        >
                          <UserPlus className="w-4 h-4 mr-1" />
                          Join
                        </Button>
                      ) : (
                        <span className="flex-1 text-center text-zinc-500 text-sm py-2">Full</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
