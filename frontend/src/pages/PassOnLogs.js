import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useWebSocket } from '@/context/WebSocketContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { FileText, Plus, Clock, User, Filter } from 'lucide-react';

export default function PassOnLogs() {
  const { user } = useAuth();
  const { lastMessage } = useWebSocket();
  const [logs, setLogs] = useState([]);
  const [battalions, setBattalions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ type: 'all', battalion_id: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [newLog, setNewLog] = useState({
    log_type: 'all',
    battalion_id: '',
    title: '',
    content: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter.type && filter.type !== 'all') params.append('log_type', filter.type);
      if (filter.battalion_id) params.append('battalion_id', filter.battalion_id);

      const [logsRes, batRes] = await Promise.all([
        fetch(`${API}/pass-on-logs?${params}`, { credentials: 'include' }),
        fetch(`${API}/battalions`, { credentials: 'include' }),
      ]);

      if (logsRes.ok) setLogs(await logsRes.json());
      if (batRes.ok) setBattalions(await batRes.json());
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (lastMessage?.type === 'new_pass_on_log') {
      fetchData();
    }
  }, [lastMessage, fetchData]);

  const createLog = async () => {
    if (!newLog.title || !newLog.content) {
      return toast.error('Title and content required');
    }

    try {
      const response = await fetch(`${API}/pass-on-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newLog),
      });

      if (response.ok) {
        toast.success('Log entry created');
        setNewLog({ log_type: 'all', battalion_id: '', title: '', content: '' });
        setShowCreate(false);
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to create log');
      }
    } catch (error) {
      toast.error('Failed to create log entry');
    }
  };

  const logTypeColors = {
    all: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    ems: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    fire: 'bg-red-500/20 text-red-400 border-red-500/30',
    battalion: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  };

  const canCreate = ['county_wide', 'district', 'station', 'officer'].includes(user?.admin_level);

  return (
    <Layout>
      <div className="space-y-6" data-testid="pass-on-logs">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
              Pass-On Logs
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Shift communications and important information
            </p>
          </div>

          {canCreate && (
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
              <DialogTrigger asChild>
                <Button className="bg-red-600 hover:bg-red-700 btn-primary-glow" data-testid="create-log-btn">
                  <Plus className="w-4 h-4 mr-2" />
                  New Entry
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-zinc-900 border-zinc-800 max-w-lg">
                <DialogHeader>
                  <DialogTitle className="font-heading text-white">Create Pass-On Log Entry</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-label block mb-2">Log Type</label>
                      <Select
                        value={newLog.log_type}
                        onValueChange={(value) => setNewLog({ ...newLog, log_type: value })}
                      >
                        <SelectTrigger className="bg-zinc-950 border-zinc-800">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-900 border-zinc-800">
                          <SelectItem value="all">All Members</SelectItem>
                          <SelectItem value="ems">EMS</SelectItem>
                          <SelectItem value="fire">Fire</SelectItem>
                          <SelectItem value="battalion">Battalion</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {newLog.log_type === 'battalion' && (
                      <div>
                        <label className="text-label block mb-2">Battalion</label>
                        <Select
                          value={newLog.battalion_id}
                          onValueChange={(value) => setNewLog({ ...newLog, battalion_id: value })}
                        >
                          <SelectTrigger className="bg-zinc-950 border-zinc-800">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                          <SelectContent className="bg-zinc-900 border-zinc-800">
                            {battalions.map((bat) => (
                              <SelectItem key={bat.battalion_id} value={bat.battalion_id}>
                                {bat.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-label block mb-2">Title</label>
                    <Input
                      value={newLog.title}
                      onChange={(e) => setNewLog({ ...newLog, title: e.target.value })}
                      placeholder="Brief summary"
                      className="bg-zinc-950 border-zinc-800"
                      data-testid="log-title-input"
                    />
                  </div>

                  <div>
                    <label className="text-label block mb-2">Content</label>
                    <Textarea
                      value={newLog.content}
                      onChange={(e) => setNewLog({ ...newLog, content: e.target.value })}
                      placeholder="Detailed information..."
                      rows={5}
                      className="bg-zinc-950 border-zinc-800"
                      data-testid="log-content-input"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setShowCreate(false)} className="bg-zinc-800 border-zinc-700">
                      Cancel
                    </Button>
                    <Button onClick={createLog} className="bg-red-600 hover:bg-red-700" data-testid="submit-log-btn">
                      Create Entry
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Filters */}
        <div className="control-card p-4">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
            <div className="flex items-center gap-2 text-zinc-400">
              <Filter className="w-4 h-4" />
              <span className="text-label">Filter by</span>
            </div>

            <Tabs value={filter.type} onValueChange={(value) => setFilter({ ...filter, type: value })}>
              <TabsList className="bg-zinc-800">
                <TabsTrigger value="all" className="data-[state=active]:bg-blue-600">All</TabsTrigger>
                <TabsTrigger value="ems" className="data-[state=active]:bg-cyan-600">EMS</TabsTrigger>
                <TabsTrigger value="fire" className="data-[state=active]:bg-red-600">Fire</TabsTrigger>
                <TabsTrigger value="battalion" className="data-[state=active]:bg-amber-600">Battalion</TabsTrigger>
              </TabsList>
            </Tabs>

            {filter.type === 'battalion' && (
              <Select
                value={filter.battalion_id}
                onValueChange={(value) => setFilter({ ...filter, battalion_id: value === 'all' ? '' : value })}
              >
                <SelectTrigger className="w-40 bg-zinc-950 border-zinc-800">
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
            )}
          </div>
        </div>

        {/* Logs List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : logs.length === 0 ? (
          <div className="control-card p-12 text-center">
            <FileText className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
            <p className="text-zinc-400">No log entries found</p>
            <p className="text-zinc-500 text-sm mt-1">
              {canCreate ? 'Create the first entry above' : 'Check back later for updates'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map((log) => (
              <div
                key={log.log_id}
                className={`log-entry log-entry-${log.log_type}`}
                data-testid={`log-entry-${log.log_id}`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <Badge className={logTypeColors[log.log_type]}>
                      {log.log_type === 'all' ? 'All Members' :
                       log.log_type.toUpperCase()}
                    </Badge>
                    {log.battalion_id && (
                      <Badge className="bg-zinc-800 text-zinc-400">
                        {battalions.find(b => b.battalion_id === log.battalion_id)?.name}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-zinc-500 text-xs">
                    <Clock className="w-3 h-3" />
                    {new Date(log.created_at).toLocaleString()}
                  </div>
                </div>

                <h3 className="font-heading font-bold text-white text-lg mb-2">{log.title}</h3>
                <p className="text-zinc-300 whitespace-pre-wrap">{log.content}</p>

                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/5">
                  <User className="w-4 h-4 text-zinc-500" />
                  <span className="text-zinc-400 text-sm">{log.author_name}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
