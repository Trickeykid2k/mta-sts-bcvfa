import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { 
  Truck, Users, MapPin, Radio, AlertTriangle, 
  ExternalLink, ChevronRight, Clock
} from 'lucide-react';

export default function StationView() {
  const { stationId } = useParams();
  const [loading, setLoading] = useState(true);
  const [stationData, setStationData] = useState(null);

  const fetchStationData = useCallback(async () => {
    try {
      const response = await fetch(`${API}/stations/${stationId}`, {
        credentials: 'include',
      });

      if (response.ok) {
        const data = await response.json();
        setStationData(data);
      } else {
        toast.error('Failed to load station data');
      }
    } catch (error) {
      console.error('Failed to fetch station:', error);
    } finally {
      setLoading(false);
    }
  }, [stationId]);

  useEffect(() => {
    fetchStationData();
  }, [fetchStationData]);

  const getStatusClass = (status, crewCount) => {
    if (status === 'out_of_service') return 'status-out-of-service';
    if (crewCount === 0) return 'status-unstaffed';
    return 'status-staffed';
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (!stationData) {
    return (
      <Layout>
        <div className="control-card p-12 text-center">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
          <p className="text-zinc-400">Station not found</p>
        </div>
      </Layout>
    );
  }

  const { station, apparatus, nearby_stations } = stationData;

  return (
    <Layout>
      <div className="space-y-6" data-testid="station-view">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
              {station.name}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <MapPin className="w-4 h-4 text-zinc-500" />
              <span className="text-zinc-400 text-sm">Station Dashboard</span>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="bg-zinc-800 border-zinc-700 hover:bg-zinc-700 text-white"
              onClick={() => window.open(`/tv/${stationId}`, '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              TV Display
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white btn-primary-glow"
            >
              <Radio className="w-4 h-4 mr-2" />
              Page Station
            </Button>
          </div>
        </div>

        {/* Station Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="control-card p-4">
            <p className="text-label mb-1">Total Apparatus</p>
            <p className="text-3xl font-heading font-bold text-white">{apparatus.length}</p>
          </div>
          <div className="control-card p-4">
            <p className="text-label mb-1">On Duty</p>
            <p className="text-3xl font-heading font-bold text-emerald-400">
              {apparatus.filter(a => a.status === 'on_duty').length}
            </p>
          </div>
          <div className="control-card p-4">
            <p className="text-label mb-1">Off Duty</p>
            <p className="text-3xl font-heading font-bold text-zinc-400">
              {apparatus.filter(a => a.status === 'off_duty').length}
            </p>
          </div>
          <div className="control-card p-4">
            <p className="text-label mb-1">Out of Service</p>
            <p className="text-3xl font-heading font-bold text-rose-400">
              {apparatus.filter(a => a.status === 'out_of_service').length}
            </p>
          </div>
        </div>

        {/* Apparatus */}
        <div className="control-card p-6">
          <h2 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
            <Truck className="w-5 h-5 text-red-500" />
            Station Apparatus
          </h2>

          <div className="space-y-3">
            {apparatus.map((app) => (
              <div
                key={app.apparatus_id}
                className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-sm border border-white/5"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${
                    app.status === 'on_duty' ? 'bg-emerald-500 animate-pulse' :
                    app.status === 'out_of_service' ? 'bg-rose-500' : 'bg-zinc-600'
                  }`} />
                  <div>
                    <h3 className="font-heading font-bold text-white">{app.name}</h3>
                    <p className="text-zinc-500 text-xs font-mono uppercase">{app.apparatus_type}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm text-zinc-400">Crew</p>
                    <p className="font-mono text-white">{app.current_crew?.length || 0}/{app.max_positions}</p>
                  </div>
                  <Badge className={getStatusClass(app.status, app.current_crew?.length)}>
                    {app.status === 'on_duty' ? 'On Duty' :
                     app.status === 'out_of_service' ? 'OOS' : 'Off Duty'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nearby Stations */}
        {nearby_stations?.length > 0 && (
          <div className="control-card p-6">
            <h2 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-500" />
              Nearby Stations
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {nearby_stations.map((ns) => (
                <div
                  key={ns.station_id}
                  className="p-4 bg-zinc-900/50 rounded-sm border border-white/5 hover:border-white/10 transition-colors cursor-pointer"
                  onClick={() => window.location.href = `/station/${ns.station_id}`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading font-bold text-white">{ns.name}</h3>
                    <ChevronRight className="w-4 h-4 text-zinc-500" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
