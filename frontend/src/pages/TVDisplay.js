import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { API } from '@/App';
import { Badge } from '@/components/ui/badge';
import { Truck, Users, Clock, Shield, Activity, MapPin } from 'lucide-react';

export default function TVDisplay() {
  const { stationId } = useParams();
  const [stationData, setStationData] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const fetchStationData = async () => {
      try {
        const response = await fetch(`${API}/stations/${stationId}`);
        if (response.ok) {
          const data = await response.json();
          setStationData(data);
        }
      } catch (error) {
        console.error('Failed to fetch station data:', error);
      }
    };

    fetchStationData();
    const dataInterval = setInterval(fetchStationData, 30000); // Refresh every 30 seconds
    const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);

    return () => {
      clearInterval(dataInterval);
      clearInterval(timeInterval);
    };
  }, [stationId]);

  if (!stationData) {
    return (
      <div className="tv-mode flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-zinc-400 font-mono text-xl">LOADING STATION DATA...</p>
        </div>
      </div>
    );
  }

  const { station, apparatus, nearby_stations } = stationData;
  const onDutyApparatus = apparatus.filter(a => a.status === 'on_duty');
  const offDutyApparatus = apparatus.filter(a => a.status === 'off_duty');
  const oosApparatus = apparatus.filter(a => a.status === 'out_of_service');

  return (
    <div className="tv-mode" data-testid="tv-display">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 rounded-sm bg-red-600 flex items-center justify-center btn-primary-glow">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-heading font-black tracking-tighter text-white uppercase">
              {station.name}
            </h1>
            <p className="text-zinc-400 font-mono text-lg">STATION DISPLAY</p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-5xl font-mono font-bold text-white">
            {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className="text-zinc-400 font-mono">
            {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="control-card p-6 text-center">
          <Activity className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
          <p className="text-5xl font-heading font-black text-emerald-400">{onDutyApparatus.length}</p>
          <p className="text-label mt-2">On Duty</p>
        </div>
        <div className="control-card p-6 text-center">
          <Clock className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <p className="text-5xl font-heading font-black text-zinc-400">{offDutyApparatus.length}</p>
          <p className="text-label mt-2">Off Duty</p>
        </div>
        <div className="control-card p-6 text-center">
          <Truck className="w-8 h-8 text-rose-400 mx-auto mb-2" />
          <p className="text-5xl font-heading font-black text-rose-400">{oosApparatus.length}</p>
          <p className="text-label mt-2">Out of Service</p>
        </div>
        <div className="control-card p-6 text-center">
          <Users className="w-8 h-8 text-blue-400 mx-auto mb-2" />
          <p className="text-5xl font-heading font-black text-blue-400">
            {apparatus.reduce((sum, a) => sum + (a.current_crew?.length || 0), 0)}
          </p>
          <p className="text-label mt-2">Personnel</p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-3 gap-6">
        {/* On Duty Apparatus */}
        <div className="col-span-2">
          <h2 className="text-2xl font-heading font-bold text-white mb-4 flex items-center gap-2">
            <div className="live-dot" />
            ON DUTY APPARATUS
          </h2>
          
          {onDutyApparatus.length === 0 ? (
            <div className="control-card p-8 text-center">
              <p className="text-zinc-500 text-xl">No apparatus currently on duty</p>
            </div>
          ) : (
            <div className="status-grid">
              {onDutyApparatus.map((app) => (
                <div key={app.apparatus_id} className="control-card p-6 border-l-4 border-l-emerald-500">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-2xl font-heading font-black text-white">{app.name}</h3>
                      <p className="text-zinc-500 font-mono uppercase">{app.apparatus_type}</p>
                    </div>
                    <Badge className="status-staffed text-lg px-3 py-1">
                      {app.current_crew?.length || 0}/{app.max_positions}
                    </Badge>
                  </div>

                  {/* Crew Progress Bar */}
                  <div className="h-3 bg-zinc-800 rounded-full overflow-hidden mb-4">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${((app.current_crew?.length || 0) / app.max_positions) * 100}%` }}
                    />
                  </div>

                  {/* Crew Names would go here if we had them */}
                  <p className="text-zinc-400 text-sm">
                    {app.current_crew?.length || 0} crew member{(app.current_crew?.length || 0) !== 1 ? 's' : ''} assigned
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Nearby Stations */}
          {nearby_stations?.length > 0 && (
            <div>
              <h2 className="text-xl font-heading font-bold text-white mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-400" />
                NEARBY STATIONS
              </h2>
              <div className="space-y-3">
                {nearby_stations.map((ns) => (
                  <div key={ns.station_id} className="control-card p-4">
                    <p className="font-heading font-bold text-white">{ns.name}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Off Duty */}
          {offDutyApparatus.length > 0 && (
            <div>
              <h2 className="text-xl font-heading font-bold text-zinc-400 mb-4">OFF DUTY</h2>
              <div className="space-y-2">
                {offDutyApparatus.map((app) => (
                  <div key={app.apparatus_id} className="control-card p-3 opacity-60">
                    <p className="font-heading font-bold text-zinc-400">{app.name}</p>
                    <p className="text-xs text-zinc-600 font-mono">{app.apparatus_type}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Out of Service */}
          {oosApparatus.length > 0 && (
            <div>
              <h2 className="text-xl font-heading font-bold text-rose-400 mb-4">OUT OF SERVICE</h2>
              <div className="space-y-2">
                {oosApparatus.map((app) => (
                  <div key={app.apparatus_id} className="control-card p-3 border border-rose-500/30">
                    <p className="font-heading font-bold text-rose-400">{app.name}</p>
                    <p className="text-xs text-zinc-600 font-mono">{app.apparatus_type}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-8 left-8 right-8 flex items-center justify-between text-zinc-600">
        <p className="font-mono text-sm">BCVFA STAFFING SYSTEM</p>
        <p className="font-mono text-sm">AUTO-REFRESH: 30 SECONDS</p>
      </div>
    </div>
  );
}
