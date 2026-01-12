import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { API } from '@/App';
import Layout from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { 
  Building2, Truck, Users, Upload, FileSpreadsheet, Plus, 
  Settings, LayoutDashboard, GripVertical, Eye, EyeOff,
  Download, AlertCircle, CheckCircle, Loader2, Gauge, Save,
  Search, UserCog, Shield, ChevronRight, History, ArrowRight,
  Pencil, Trash2, UserPlus, UserMinus
} from 'lucide-react';

export default function GlobalAdminPanel() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('import');
  const [companies, setCompanies] = useState([]);
  const [battalions, setBattalions] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Import states
  const [importType, setImportType] = useState('stations');
  const [csvContent, setCsvContent] = useState('');
  const [manualEntries, setManualEntries] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importResults, setImportResults] = useState(null);
  const [updateExisting, setUpdateExisting] = useState(true);

  // Dashboard config states
  const [dashboardConfigs, setDashboardConfigs] = useState([]);
  const [selectedLevel, setSelectedLevel] = useState('member');
  const [editingConfig, setEditingConfig] = useState(null);
  const [widgetTypes, setWidgetTypes] = useState([]);

  // Minimum staffing states
  const [minimumStaffing, setMinimumStaffing] = useState([]);
  const [savingStaffing, setSavingStaffing] = useState(false);

  // User management states
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [updatingUser, setUpdatingUser] = useState(false);

  // Audit log states
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

  // Apparatus types management states
  const [apparatusTypes, setApparatusTypes] = useState([]);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeDesc, setNewTypeDesc] = useState('');
  const [editingType, setEditingType] = useState(null);
  const [savingType, setSavingType] = useState(false);

  // Apparatus management states
  const [apparatusList, setApparatusList] = useState([]);
  const [newApparatus, setNewApparatus] = useState({ name: '', apparatus_type: '', company_id: '', max_positions: 4 });
  const [editingApparatus, setEditingApparatus] = useState(null);
  const [savingApparatus, setSavingApparatus] = useState(false);

  // New member states
  const [newMember, setNewMember] = useState({ email: '', name: '', losap_number: '', phone: '', admin_level: 'member' });
  const [creatingMember, setCreatingMember] = useState(false);
  const [deletingMember, setDeletingMember] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [compRes, batRes, staRes, configsRes, widgetTypesRes, staffingRes, usersRes, auditRes, typesRes, apparatusRes] = await Promise.all([
        fetch(`${API}/companies`, { credentials: 'include' }),
        fetch(`${API}/battalions`, { credentials: 'include' }),
        fetch(`${API}/stations`, { credentials: 'include' }),
        fetch(`${API}/dashboard-configs`, { credentials: 'include' }),
        fetch(`${API}/dashboard-widget-types`, { credentials: 'include' }),
        fetch(`${API}/minimum-staffing`, { credentials: 'include' }),
        fetch(`${API}/users`, { credentials: 'include' }),
        fetch(`${API}/audit-logs?limit=100`, { credentials: 'include' }),
        fetch(`${API}/apparatus-types`, { credentials: 'include' }),
        fetch(`${API}/apparatus`, { credentials: 'include' }),
      ]);

      if (compRes.ok) setCompanies(await compRes.json());
      if (batRes.ok) setBattalions(await batRes.json());
      if (staRes.ok) setStations(await staRes.json());
      if (configsRes.ok) setDashboardConfigs(await configsRes.json());
      if (widgetTypesRes.ok) {
        const data = await widgetTypesRes.json();
        setWidgetTypes(data.widget_types || []);
      }
      if (staffingRes.ok) setMinimumStaffing(await staffingRes.json());
      if (usersRes.ok) setAllUsers(await usersRes.json());
      if (auditRes.ok) setAuditLogs(await auditRes.json());
      if (typesRes.ok) setApparatusTypes(await typesRes.json());
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Check if user is county_wide admin
  if (user?.admin_level !== 'county_wide') {
    return (
      <Layout>
        <div className="control-card p-12 text-center">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h2 className="text-xl font-heading font-bold text-white mb-2">Access Denied</h2>
          <p className="text-zinc-400">This page is only accessible to County-Wide administrators.</p>
        </div>
      </Layout>
    );
  }

  // Parse CSV content
  const parseCSV = (content, type) => {
    const lines = content.trim().split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
    const data = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim());
      const row = {};
      headers.forEach((header, idx) => {
        row[header] = values[idx] || '';
      });
      data.push(row);
    }

    return data;
  };

  // Handle file upload
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      setCsvContent(e.target.result);
      const parsed = parseCSV(e.target.result, importType);
      setManualEntries(parsed);
      toast.success(`Parsed ${parsed.length} entries from CSV`);
    };
    reader.readAsText(file);
  };

  // Add manual entry
  const addManualEntry = () => {
    const emptyEntry = importType === 'stations' 
      ? { name: '', company_id: '', battalion_id: '', zone_id: '' }
      : importType === 'apparatus'
      ? { apparatus_id: '', name: '', apparatus_type: 'Engine', station_id: '', company_id: '', max_positions: '4', status: 'off_duty' }
      : { email: '', name: '', losap_number: '', phone: '', admin_level: 'member', company_ids: '' };
    
    setManualEntries([...manualEntries, emptyEntry]);
  };

  // Update manual entry
  const updateEntry = (index, field, value) => {
    const updated = [...manualEntries];
    updated[index][field] = value;
    setManualEntries(updated);
  };

  // Remove entry
  const removeEntry = (index) => {
    setManualEntries(manualEntries.filter((_, i) => i !== index));
  };

  // Import data
  const handleImport = async () => {
    if (manualEntries.length === 0) {
      toast.error('No entries to import');
      return;
    }

    setImporting(true);
    setImportResults(null);

    try {
      // Prepare data based on type
      let payload;
      let endpoint;

      if (importType === 'stations') {
        endpoint = `${API}/bulk/stations`;
        payload = { stations: manualEntries };
      } else if (importType === 'apparatus') {
        endpoint = `${API}/bulk/apparatus`;
        payload = { 
          apparatus: manualEntries.map(e => ({
            ...e,
            max_positions: parseInt(e.max_positions) || 4
          })),
          update_existing: updateExisting
        };
      } else {
        endpoint = `${API}/bulk/personnel`;
        payload = { 
          personnel: manualEntries.map(e => ({
            ...e,
            company_ids: e.company_ids ? e.company_ids.split(';').map(id => id.trim()) : []
          }))
        };
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const results = await response.json();
      setImportResults(results);

      if (results.success > 0) {
        toast.success(`Successfully imported ${results.success} entries${results.updated ? ` (${results.updated} updated, ${results.created} created)` : ''}`);
        fetchData();
      }
      if (results.failed > 0) {
        toast.error(`Failed to import ${results.failed} entries`);
      }
    } catch (error) {
      toast.error('Import failed: ' + error.message);
    } finally {
      setImporting(false);
    }
  };

  // Download CSV template
  const downloadTemplate = () => {
    let content = '';
    if (importType === 'stations') {
      content = 'name,company_id,battalion_id,zone_id\nStation 1,comp_xxx,bat_xxx,zone_xxx';
    } else if (importType === 'apparatus') {
      content = 'apparatus_id,name,apparatus_type,station_id,company_id,max_positions,status\n,Engine 301,Engine,sta_xxx,comp_xxx,4,off_duty\napp_existing,Engine 302,Engine,sta_xxx,comp_xxx,6,on_duty';
    } else {
      content = 'email,name,losap_number,phone,admin_level,company_ids\njohn@example.com,John Doe,12345,410-555-0123,member,comp_xxx;comp_yyy';
    }

    const blob = new Blob([content], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${importType}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Save minimum staffing
  const saveMinimumStaffing = async () => {
    setSavingStaffing(true);
    try {
      const response = await fetch(`${API}/minimum-staffing`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(minimumStaffing),
      });

      if (response.ok) {
        toast.success('Minimum staffing requirements saved');
        const updated = await response.json();
        setMinimumStaffing(updated);
      } else {
        toast.error('Failed to save minimum staffing');
      }
    } catch (error) {
      toast.error('Failed to save: ' + error.message);
    } finally {
      setSavingStaffing(false);
    }
  };

  // Update minimum staffing entry
  const updateStaffingEntry = (index, field, value) => {
    const updated = [...minimumStaffing];
    updated[index][field] = field === 'minimum_positions' ? parseInt(value) || 0 : value;
    setMinimumStaffing(updated);
  };

  // Load dashboard config for editing
  const loadConfigForEditing = async (level) => {
    try {
      const response = await fetch(`${API}/dashboard-config/${level}`, { credentials: 'include' });
      if (response.ok) {
        const config = await response.json();
        setEditingConfig(config);
        setSelectedLevel(level);
      }
    } catch (error) {
      toast.error('Failed to load configuration');
    }
  };

  // Save dashboard config
  const saveDashboardConfig = async () => {
    if (!editingConfig) return;

    try {
      const response = await fetch(`${API}/dashboard-config/${selectedLevel}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingConfig),
      });

      if (response.ok) {
        toast.success('Dashboard configuration saved');
        fetchData();
      } else {
        toast.error('Failed to save configuration');
      }
    } catch (error) {
      toast.error('Failed to save configuration');
    }
  };

  // Toggle widget enabled
  const toggleWidget = (widgetId) => {
    if (!editingConfig) return;
    
    const widgets = editingConfig.widgets.map(w => 
      w.widget_id === widgetId ? { ...w, enabled: !w.enabled } : w
    );
    setEditingConfig({ ...editingConfig, widgets });
  };

  // Add widget
  const addWidget = (widgetType) => {
    if (!editingConfig) return;
    
    const newWidget = {
      widget_id: `${widgetType}_${Date.now()}`,
      widget_type: widgetType,
      title: widgetTypes.find(w => w.type === widgetType)?.name || widgetType,
      enabled: true,
      position: editingConfig.widgets.length,
      config: {}
    };
    
    setEditingConfig({
      ...editingConfig,
      widgets: [...editingConfig.widgets, newWidget]
    });
  };

  // Remove widget
  const removeWidget = (widgetId) => {
    if (!editingConfig) return;
    
    const widgets = editingConfig.widgets.filter(w => w.widget_id !== widgetId);
    setEditingConfig({ ...editingConfig, widgets });
  };

  // User search function
  const handleUserSearch = async () => {
    if (!userSearch.trim()) {
      setSearchResults([]);
      return;
    }
    
    setSearching(true);
    try {
      const response = await fetch(`${API}/users/search?q=${encodeURIComponent(userSearch)}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const users = await response.json();
        setSearchResults(users);
      } else {
        toast.error('Search failed');
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Failed to search users');
    } finally {
      setSearching(false);
    }
  };

  // Update user admin level
  const updateUserAdminLevel = async (userId, newLevel) => {
    setUpdatingUser(true);
    try {
      const response = await fetch(`${API}/users/${userId}/admin-level?level=${newLevel}`, {
        method: 'PUT',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast.success('Admin level updated');
        // Update local state
        setAllUsers(prev => prev.map(u => 
          u.user_id === userId ? { ...u, admin_level: newLevel } : u
        ));
        setSearchResults(prev => prev.map(u => 
          u.user_id === userId ? { ...u, admin_level: newLevel } : u
        ));
        if (selectedUser?.user_id === userId) {
          setSelectedUser({ ...selectedUser, admin_level: newLevel });
        }
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to update admin level');
      }
    } catch (error) {
      console.error('Update error:', error);
      toast.error('Failed to update admin level');
    } finally {
      setUpdatingUser(false);
    }
  };

  // Apparatus type functions
  const addApparatusType = async () => {
    if (!newTypeName.trim()) {
      toast.error('Type name is required');
      return;
    }
    
    setSavingType(true);
    try {
      const params = new URLSearchParams({ name: newTypeName });
      if (newTypeDesc) params.append('description', newTypeDesc);
      
      const response = await fetch(`${API}/apparatus-types?${params}`, {
        method: 'POST',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast.success('Apparatus type added');
        setNewTypeName('');
        setNewTypeDesc('');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to add apparatus type');
      }
    } catch (error) {
      toast.error('Failed to add apparatus type');
    } finally {
      setSavingType(false);
    }
  };

  const updateApparatusType = async (typeId, name, description) => {
    setSavingType(true);
    try {
      const params = new URLSearchParams({ name });
      if (description) params.append('description', description);
      
      const response = await fetch(`${API}/apparatus-types/${typeId}?${params}`, {
        method: 'PUT',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast.success('Apparatus type updated');
        setEditingType(null);
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to update apparatus type');
      }
    } catch (error) {
      toast.error('Failed to update apparatus type');
    } finally {
      setSavingType(false);
    }
  };

  const deleteApparatusType = async (typeId) => {
    if (!confirm('Delete this apparatus type?')) return;
    
    try {
      const response = await fetch(`${API}/apparatus-types/${typeId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast.success('Apparatus type deleted');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to delete apparatus type');
      }
    } catch (error) {
      toast.error('Failed to delete apparatus type');
    }
  };

  // Member management functions
  const createMember = async () => {
    if (!newMember.email || !newMember.name) {
      toast.error('Email and name are required');
      return;
    }
    
    setCreatingMember(true);
    try {
      const params = new URLSearchParams({
        email: newMember.email,
        name: newMember.name,
        admin_level: newMember.admin_level
      });
      if (newMember.losap_number) params.append('losap_number', newMember.losap_number);
      if (newMember.phone) params.append('phone', newMember.phone);
      
      const response = await fetch(`${API}/members?${params}`, {
        method: 'POST',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast.success('Member created successfully');
        setNewMember({ email: '', name: '', losap_number: '', phone: '', admin_level: 'member' });
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to create member');
      }
    } catch (error) {
      toast.error('Failed to create member');
    } finally {
      setCreatingMember(false);
    }
  };

  const deleteMember = async (userId) => {
    if (!confirm('Are you sure you want to delete this member? This action cannot be undone.')) return;
    
    setDeletingMember(userId);
    try {
      const response = await fetch(`${API}/members/${userId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast.success('Member deleted successfully');
        setSelectedUser(null);
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Failed to delete member');
      }
    } catch (error) {
      toast.error('Failed to delete member');
    } finally {
      setDeletingMember(null);
    }
  };

  // Admin level display helper
  const getAdminLevelBadge = (level) => {
    const colors = {
      county_wide: 'bg-red-500/20 text-red-400 border-red-500/30',
      district: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
      station: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      officer: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      crew_leader: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
      member: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
    };
    const labels = {
      county_wide: 'County-Wide',
      district: 'District',
      station: 'Station',
      officer: 'Officer',
      crew_leader: 'Crew Leader',
      member: 'Member',
    };
    return (
      <Badge className={`${colors[level] || colors.member} text-xs border`}>
        {labels[level] || level}
      </Badge>
    );
  };

  const adminLevels = [
    { value: 'member', label: 'Member' },
    { value: 'crew_leader', label: 'Crew Leader' },
    { value: 'officer', label: 'Officer' },
    { value: 'station', label: 'Station' },
    { value: 'district', label: 'District' },
    { value: 'county_wide', label: 'County-Wide' },
  ];

  return (
    <Layout>
      <div className="space-y-6" data-testid="global-admin-panel">
        {/* Header */}
        <div>
          <h1 className="text-2xl md:text-4xl font-heading font-black tracking-tighter text-white uppercase">
            Global Administration
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Manage data imports, configurations, members, and apparatus types
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-zinc-900 border border-zinc-800 flex-wrap">
            <TabsTrigger value="import" className="data-[state=active]:bg-red-600">
              <Upload className="w-4 h-4 mr-2" />
              Data Import
            </TabsTrigger>
            <TabsTrigger value="apparatus-types" className="data-[state=active]:bg-red-600" data-testid="apparatus-types-tab">
              <Truck className="w-4 h-4 mr-2" />
              Apparatus Types
            </TabsTrigger>
            <TabsTrigger value="members" className="data-[state=active]:bg-red-600" data-testid="members-tab">
              <UserPlus className="w-4 h-4 mr-2" />
              Members
            </TabsTrigger>
            <TabsTrigger value="dashboards" className="data-[state=active]:bg-red-600">
              <LayoutDashboard className="w-4 h-4 mr-2" />
              Dashboard Config
            </TabsTrigger>
            <TabsTrigger value="staffing" className="data-[state=active]:bg-red-600">
              <Gauge className="w-4 h-4 mr-2" />
              Min Staffing
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-red-600" data-testid="user-management-tab">
              <UserCog className="w-4 h-4 mr-2" />
              User Management
            </TabsTrigger>
            <TabsTrigger value="audit" className="data-[state=active]:bg-red-600" data-testid="audit-log-tab">
              <History className="w-4 h-4 mr-2" />
              Audit Log
            </TabsTrigger>
          </TabsList>

          {/* Data Import Tab */}
          <TabsContent value="import" className="space-y-6">
            {/* Import Type Selection */}
            <div className="control-card p-4">
              <div className="flex flex-wrap items-center gap-4">
                <Label className="text-label">Import Type:</Label>
                <div className="flex gap-2">
                  <Button
                    variant={importType === 'stations' ? 'default' : 'outline'}
                    onClick={() => { setImportType('stations'); setManualEntries([]); setImportResults(null); }}
                    className={importType === 'stations' ? 'bg-red-600' : 'bg-zinc-800 border-zinc-700'}
                  >
                    <Building2 className="w-4 h-4 mr-2" />
                    Stations
                  </Button>
                  <Button
                    variant={importType === 'apparatus' ? 'default' : 'outline'}
                    onClick={() => { setImportType('apparatus'); setManualEntries([]); setImportResults(null); }}
                    className={importType === 'apparatus' ? 'bg-red-600' : 'bg-zinc-800 border-zinc-700'}
                  >
                    <Truck className="w-4 h-4 mr-2" />
                    Apparatus
                  </Button>
                  <Button
                    variant={importType === 'personnel' ? 'default' : 'outline'}
                    onClick={() => { setImportType('personnel'); setManualEntries([]); setImportResults(null); }}
                    className={importType === 'personnel' ? 'bg-red-600' : 'bg-zinc-800 border-zinc-700'}
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Personnel
                  </Button>
                </div>
              </div>

              {/* Update existing toggle for apparatus */}
              {importType === 'apparatus' && (
                <div className="flex items-center gap-3 mt-4 pt-4 border-t border-white/5">
                  <Switch
                    checked={updateExisting}
                    onCheckedChange={setUpdateExisting}
                  />
                  <Label className="text-zinc-400">Update existing apparatus (match by name or ID)</Label>
                </div>
              )}
            </div>

            {/* CSV Upload */}
            <div className="control-card p-6">
              <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                CSV Import
              </h3>
              
              <div className="flex flex-wrap gap-4 mb-4">
                <div>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="csv-upload"
                  />
                  <label
                    htmlFor="csv-upload"
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-sm cursor-pointer hover:bg-zinc-700 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    Upload CSV
                  </label>
                </div>
                <Button
                  variant="outline"
                  onClick={downloadTemplate}
                  className="bg-zinc-800 border-zinc-700"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Template
                </Button>
              </div>

              <p className="text-zinc-500 text-sm">
                Upload a CSV file with headers matching the required fields, or download a template to get started.
              </p>
            </div>

            {/* Manual Entry / Preview */}
            <div className="control-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-heading font-bold text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-blue-500" />
                  {manualEntries.length > 0 ? `Entries (${manualEntries.length})` : 'Manual Entry'}
                </h3>
                <Button
                  onClick={addManualEntry}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Entry
                </Button>
              </div>

              {manualEntries.length === 0 ? (
                <p className="text-zinc-500 text-center py-8">
                  No entries yet. Upload a CSV or add entries manually.
                </p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {manualEntries.map((entry, index) => (
                      <div key={index} className="p-4 bg-zinc-900/50 rounded-sm border border-white/5">
                        {importType === 'stations' && (
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <Select
                              value={entry.company_id}
                              onValueChange={(value) => updateEntry(index, 'company_id', value)}
                            >
                              <SelectTrigger className="bg-zinc-950 border-zinc-800">
                                <SelectValue placeholder="Station Number *" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                {companies.map(c => (
                                  <SelectItem key={c.company_id} value={c.company_id}>{c.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Input
                              placeholder="Station Name *"
                              value={entry.name}
                              onChange={(e) => updateEntry(index, 'name', e.target.value)}
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <Select
                              value={entry.battalion_id}
                              onValueChange={(value) => updateEntry(index, 'battalion_id', value)}
                            >
                              <SelectTrigger className="bg-zinc-950 border-zinc-800">
                                <SelectValue placeholder="Battalion" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                {battalions.map(b => (
                                  <SelectItem key={b.battalion_id} value={b.battalion_id}>{b.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeEntry(index)}
                              className="text-rose-400 hover:text-rose-300"
                            >
                              Remove
                            </Button>
                          </div>
                        )}

                        {importType === 'apparatus' && (
                          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                            <Select
                              value={entry.company_id}
                              onValueChange={(value) => {
                                // Auto-set station_id to match company_id for simplicity
                                updateEntry(index, 'company_id', value);
                                updateEntry(index, 'station_id', value);
                              }}
                            >
                              <SelectTrigger className="bg-zinc-950 border-zinc-800">
                                <SelectValue placeholder="Station *" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                {companies.map(c => (
                                  <SelectItem key={c.company_id} value={c.company_id}>{c.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Input
                              placeholder="Apparatus Name *"
                              value={entry.name}
                              onChange={(e) => updateEntry(index, 'name', e.target.value)}
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <Select
                              value={entry.apparatus_type}
                              onValueChange={(value) => updateEntry(index, 'apparatus_type', value)}
                            >
                              <SelectTrigger className="bg-zinc-950 border-zinc-800">
                                <SelectValue placeholder="Type" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                {apparatusTypes.map(t => (
                                  <SelectItem key={typeof t === 'string' ? t : t.id} value={typeof t === 'string' ? t : t.name}>
                                    {typeof t === 'string' ? t : t.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Input
                              type="number"
                              placeholder="Positions"
                              value={entry.max_positions || 4}
                              onChange={(e) => updateEntry(index, 'max_positions', parseInt(e.target.value) || 4)}
                              className="bg-zinc-950 border-zinc-800 w-24"
                            />
                            <Select
                              value={entry.status || 'off_duty'}
                              onValueChange={(value) => updateEntry(index, 'status', value)}
                            >
                              <SelectTrigger className="bg-zinc-950 border-zinc-800">
                                <SelectValue placeholder="Status" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                <SelectItem value="off_duty">Off Duty</SelectItem>
                                <SelectItem value="on_duty">On Duty</SelectItem>
                                <SelectItem value="out_of_service">OOS</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeEntry(index)}
                              className="text-rose-400 hover:text-rose-300"
                            >
                              Remove
                            </Button>
                          </div>
                        )}

                        {importType === 'personnel' && (
                          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                            <Input
                              placeholder="Email *"
                              value={entry.email}
                              onChange={(e) => updateEntry(index, 'email', e.target.value)}
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <Input
                              placeholder="Name *"
                              value={entry.name}
                              onChange={(e) => updateEntry(index, 'name', e.target.value)}
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <Input
                              placeholder="LOSAP #"
                              value={entry.losap_number}
                              onChange={(e) => updateEntry(index, 'losap_number', e.target.value)}
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <Input
                              placeholder="Phone"
                              value={entry.phone}
                              onChange={(e) => updateEntry(index, 'phone', e.target.value)}
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <Select
                              value={entry.admin_level}
                              onValueChange={(value) => updateEntry(index, 'admin_level', value)}
                            >
                              <SelectTrigger className="bg-zinc-950 border-zinc-800">
                                <SelectValue placeholder="Level" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                {adminLevels.map(l => (
                                  <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeEntry(index)}
                              className="text-rose-400 hover:text-rose-300"
                            >
                              Remove
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}

              {/* Import Button */}
              {manualEntries.length > 0 && (
                <div className="mt-4 flex justify-end">
                  <Button
                    onClick={handleImport}
                    disabled={importing}
                    className="bg-red-600 hover:bg-red-700 btn-primary-glow"
                  >
                    {importing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Import {manualEntries.length} Entries
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Import Results */}
            {importResults && (
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4">Import Results</h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="p-4 bg-emerald-500/10 rounded-sm border border-emerald-500/20">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-emerald-400" />
                      <span className="text-emerald-400 font-bold">{importResults.success} Successful</span>
                    </div>
                  </div>
                  <div className="p-4 bg-rose-500/10 rounded-sm border border-rose-500/20">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 text-rose-400" />
                      <span className="text-rose-400 font-bold">{importResults.failed} Failed</span>
                    </div>
                  </div>
                </div>
                
                {importResults.errors?.length > 0 && (
                  <div className="mt-4">
                    <p className="text-label mb-2">Errors:</p>
                    <div className="space-y-1">
                      {importResults.errors.map((error, i) => (
                        <p key={i} className="text-rose-400 text-sm">{error}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* Apparatus Types Tab */}
          <TabsContent value="apparatus-types" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Add New Type */}
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-500" />
                  Add New Apparatus Type
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <Label className="text-label">Type Name *</Label>
                    <Input
                      placeholder="e.g., Heavy Rescue"
                      value={newTypeName}
                      onChange={(e) => setNewTypeName(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 mt-1"
                      data-testid="new-type-name"
                    />
                  </div>
                  <div>
                    <Label className="text-label">Description</Label>
                    <Input
                      placeholder="Brief description of this apparatus type"
                      value={newTypeDesc}
                      onChange={(e) => setNewTypeDesc(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 mt-1"
                      data-testid="new-type-desc"
                    />
                  </div>
                  <Button
                    onClick={addApparatusType}
                    disabled={savingType || !newTypeName.trim()}
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    data-testid="add-type-btn"
                  >
                    {savingType ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                    Add Apparatus Type
                  </Button>
                </div>
              </div>

              {/* Existing Types */}
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-blue-500" />
                  Apparatus Types ({apparatusTypes.length})
                </h3>
                
                <ScrollArea className="h-[400px]">
                  <div className="space-y-2">
                    {apparatusTypes.map((type) => (
                      <div
                        key={type.id}
                        className="p-3 bg-zinc-900/50 rounded-sm border border-white/5"
                      >
                        {editingType?.id === type.id ? (
                          <div className="space-y-2">
                            <Input
                              value={editingType.name}
                              onChange={(e) => setEditingType({ ...editingType, name: e.target.value })}
                              className="bg-zinc-950 border-zinc-800"
                              autoFocus
                            />
                            <Input
                              value={editingType.description || ''}
                              onChange={(e) => setEditingType({ ...editingType, description: e.target.value })}
                              placeholder="Description"
                              className="bg-zinc-950 border-zinc-800"
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => updateApparatusType(type.id, editingType.name, editingType.description)}
                                disabled={savingType}
                                className="bg-emerald-600 hover:bg-emerald-700"
                              >
                                {savingType ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                                <span className="ml-1">Save</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingType(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-white font-medium">{type.name}</p>
                              {type.description && (
                                <p className="text-zinc-500 text-xs">{type.description}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingType(type)}
                                className="text-blue-400 hover:text-blue-300"
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deleteApparatusType(type.id)}
                                className="text-rose-400 hover:text-rose-300"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </TabsContent>

          {/* Members Management Tab */}
          <TabsContent value="members" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Add New Member */}
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-emerald-500" />
                  Add New Member
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <Label className="text-label">Email *</Label>
                    <Input
                      type="email"
                      placeholder="member@example.com"
                      value={newMember.email}
                      onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                      className="bg-zinc-950 border-zinc-800 mt-1"
                      data-testid="new-member-email"
                    />
                  </div>
                  <div>
                    <Label className="text-label">Name *</Label>
                    <Input
                      placeholder="Full Name"
                      value={newMember.name}
                      onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                      className="bg-zinc-950 border-zinc-800 mt-1"
                      data-testid="new-member-name"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-label">LOSAP #</Label>
                      <Input
                        placeholder="LOSAP Number"
                        value={newMember.losap_number}
                        onChange={(e) => setNewMember({ ...newMember, losap_number: e.target.value })}
                        className="bg-zinc-950 border-zinc-800 mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-label">Phone</Label>
                      <Input
                        placeholder="Phone Number"
                        value={newMember.phone}
                        onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })}
                        className="bg-zinc-950 border-zinc-800 mt-1"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-label">Admin Level</Label>
                    <Select
                      value={newMember.admin_level}
                      onValueChange={(value) => setNewMember({ ...newMember, admin_level: value })}
                    >
                      <SelectTrigger className="bg-zinc-950 border-zinc-800 mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-900 border-zinc-800">
                        {adminLevels.map(l => (
                          <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={createMember}
                    disabled={creatingMember || !newMember.email || !newMember.name}
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    data-testid="add-member-btn"
                  >
                    {creatingMember ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserPlus className="w-4 h-4 mr-2" />}
                    Add Member
                  </Button>
                </div>

                <div className="mt-6 p-4 bg-blue-500/10 rounded-sm border border-blue-500/20">
                  <h4 className="text-blue-400 font-medium text-sm mb-2">Note</h4>
                  <p className="text-zinc-400 text-sm">
                    Members created here will need to complete registration when they first log in with Google.
                    Their email must match the Google account they use to sign in.
                  </p>
                </div>
              </div>

              {/* Delete Member */}
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
                  <UserMinus className="w-5 h-5 text-rose-500" />
                  Delete Member
                </h3>
                <p className="text-zinc-400 text-sm mb-4">
                  Search for a member to delete. This action cannot be undone.
                </p>
                
                <div className="flex gap-2 mb-4">
                  <Input
                    placeholder="Search by name, email, or LOSAP..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUserSearch()}
                    className="bg-zinc-950 border-zinc-800"
                  />
                  <Button
                    onClick={handleUserSearch}
                    disabled={searching}
                    className="bg-zinc-700 hover:bg-zinc-600"
                  >
                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>

                <ScrollArea className="h-[350px]">
                  <div className="space-y-2">
                    {searchResults.length > 0 ? (
                      searchResults.map((u) => (
                        <div
                          key={u.user_id}
                          className="p-3 bg-zinc-900/50 rounded-sm border border-white/5 flex items-center justify-between"
                        >
                          <div>
                            <p className="text-white font-medium">{u.name}</p>
                            <p className="text-zinc-500 text-xs">{u.email}</p>
                            {u.losap_number && (
                              <p className="text-zinc-600 text-xs font-mono">LOSAP: {u.losap_number}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {getAdminLevelBadge(u.admin_level)}
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => deleteMember(u.user_id)}
                              disabled={deletingMember === u.user_id}
                              className="bg-rose-600 hover:bg-rose-700"
                            >
                              {deletingMember === u.user_id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : userSearch && !searching ? (
                      <p className="text-zinc-500 text-sm text-center py-4">No results found</p>
                    ) : (
                      <p className="text-zinc-500 text-sm text-center py-4">Search for members above</p>
                    )}
                  </div>
                </ScrollArea>

                <div className="mt-6 p-4 bg-rose-500/10 rounded-sm border border-rose-500/20">
                  <h4 className="text-rose-400 font-medium text-sm mb-2">Warning</h4>
                  <p className="text-zinc-400 text-sm">
                    Deleting a member will remove them from all apparatus crews, delete their sessions, and permanently remove their account. This action is logged for audit purposes.
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Dashboard Configuration Tab */}
          <TabsContent value="dashboards" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Level Selection */}
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4">Admin Levels</h3>
                <div className="space-y-2">
                  {adminLevels.map((level) => (
                    <button
                      key={level.value}
                      onClick={() => loadConfigForEditing(level.value)}
                      className={`w-full text-left p-3 rounded-sm transition-all ${
                        selectedLevel === level.value
                          ? 'bg-red-500/20 border border-red-500/40 text-white'
                          : 'bg-zinc-900/50 border border-white/5 text-zinc-400 hover:bg-zinc-900 hover:text-white'
                      }`}
                    >
                      <span className="font-medium">{level.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Widget Configuration */}
              <div className="lg:col-span-2 space-y-4">
                {editingConfig ? (
                  <>
                    <div className="control-card p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-heading font-bold text-white">
                          {adminLevels.find(l => l.value === selectedLevel)?.label} Dashboard
                        </h3>
                        <Button
                          onClick={saveDashboardConfig}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Save Configuration
                        </Button>
                      </div>

                      {/* Layout Options */}
                      <div className="grid grid-cols-2 gap-4 mb-6">
                        <div>
                          <Label className="text-label mb-2 block">Layout</Label>
                          <Select
                            value={editingConfig.layout}
                            onValueChange={(value) => setEditingConfig({ ...editingConfig, layout: value })}
                          >
                            <SelectTrigger className="bg-zinc-950 border-zinc-800">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-zinc-900 border-zinc-800">
                              <SelectItem value="grid">Grid</SelectItem>
                              <SelectItem value="list">List</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-label mb-2 block">Refresh Interval (seconds)</Label>
                          <Input
                            type="number"
                            value={editingConfig.refresh_interval}
                            onChange={(e) => setEditingConfig({ ...editingConfig, refresh_interval: parseInt(e.target.value) || 30 })}
                            className="bg-zinc-950 border-zinc-800"
                          />
                        </div>
                      </div>

                      {/* Widgets */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-label">Widgets</Label>
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button size="sm" variant="outline" className="bg-zinc-800 border-zinc-700">
                                <Plus className="w-4 h-4 mr-1" />
                                Add Widget
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="bg-zinc-900 border-zinc-800">
                              <DialogHeader>
                                <DialogTitle className="text-white">Add Widget</DialogTitle>
                              </DialogHeader>
                              <div className="grid grid-cols-2 gap-3 mt-4">
                                {widgetTypes.map((wt) => (
                                  <button
                                    key={wt.type}
                                    onClick={() => addWidget(wt.type)}
                                    className="p-3 text-left bg-zinc-800 rounded-sm border border-zinc-700 hover:border-red-500/50 transition-colors"
                                  >
                                    <p className="text-white font-medium text-sm">{wt.name}</p>
                                    <p className="text-zinc-500 text-xs mt-1">{wt.description}</p>
                                  </button>
                                ))}
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>

                        {editingConfig.widgets.map((widget, index) => (
                          <div
                            key={widget.widget_id}
                            className={`flex items-center justify-between p-3 rounded-sm border ${
                              widget.enabled
                                ? 'bg-zinc-900/50 border-white/10'
                                : 'bg-zinc-900/20 border-white/5 opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <GripVertical className="w-4 h-4 text-zinc-600" />
                              <div>
                                <p className="text-white font-medium">{widget.title}</p>
                                <p className="text-zinc-500 text-xs">{widget.widget_type}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => toggleWidget(widget.widget_id)}
                                className="p-2 hover:bg-white/5 rounded"
                              >
                                {widget.enabled ? (
                                  <Eye className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <EyeOff className="w-4 h-4 text-zinc-500" />
                                )}
                              </button>
                              <button
                                onClick={() => removeWidget(widget.widget_id)}
                                className="p-2 hover:bg-white/5 rounded text-rose-400"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="control-card p-12 text-center">
                    <Settings className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
                    <p className="text-zinc-400">Select an admin level to configure its dashboard</p>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Minimum Staffing Tab */}
          <TabsContent value="staffing" className="space-y-6">
            <div className="control-card p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-heading font-bold text-white flex items-center gap-2">
                    <Gauge className="w-5 h-5 text-amber-500" />
                    Minimum Staffing Requirements
                  </h3>
                  <p className="text-zinc-400 text-sm mt-1">
                    Set minimum crew positions required for each apparatus type
                  </p>
                </div>
                <Button
                  onClick={saveMinimumStaffing}
                  disabled={savingStaffing}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {savingStaffing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>

              <div className="space-y-4">
                {minimumStaffing.map((config, index) => (
                  <div
                    key={config.apparatus_type}
                    className="flex items-center gap-4 p-4 bg-zinc-900/50 rounded-sm border border-white/5"
                  >
                    <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                      <Truck className="w-5 h-5 text-zinc-400" />
                    </div>
                    <div className="flex-1">
                      <p className="text-white font-medium">{config.apparatus_type}</p>
                      <Input
                        placeholder="Description"
                        value={config.description || ''}
                        onChange={(e) => updateStaffingEntry(index, 'description', e.target.value)}
                        className="mt-2 bg-zinc-950 border-zinc-800 text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label className="text-zinc-400 text-sm">Min:</Label>
                      <Input
                        type="number"
                        min="0"
                        max="20"
                        value={config.minimum_positions}
                        onChange={(e) => updateStaffingEntry(index, 'minimum_positions', e.target.value)}
                        className="w-20 bg-zinc-950 border-zinc-800 text-center font-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Info Box */}
              <div className="mt-6 p-4 bg-blue-500/10 rounded-sm border border-blue-500/20">
                <h4 className="text-blue-400 font-medium text-sm mb-2">How Minimum Staffing Works</h4>
                <ul className="text-zinc-400 text-sm space-y-1">
                  <li>• Apparatus with crew below minimum will show a warning indicator</li>
                  <li>• Dashboard stats will highlight understaffed apparatus</li>
                  <li>• Crew leaders will receive alerts when staffing falls below minimum</li>
                </ul>
              </div>
            </div>
          </TabsContent>

          {/* User Management Tab */}
          <TabsContent value="users" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Search Panel */}
              <div className="control-card p-6">
                <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center gap-2">
                  <Search className="w-5 h-5 text-blue-500" />
                  Search Members
                </h3>
                
                <div className="flex gap-2 mb-4">
                  <Input
                    placeholder="Search by name, email, or LOSAP..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUserSearch()}
                    className="bg-zinc-950 border-zinc-800"
                    data-testid="user-search-input"
                  />
                  <Button
                    onClick={handleUserSearch}
                    disabled={searching}
                    className="bg-blue-600 hover:bg-blue-700"
                    data-testid="user-search-btn"
                  >
                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>

                {/* Search Results */}
                <ScrollArea className="h-[400px]">
                  <div className="space-y-2">
                    {searchResults.length > 0 ? (
                      searchResults.map((u) => (
                        <button
                          key={u.user_id}
                          onClick={() => setSelectedUser(u)}
                          className={`w-full text-left p-3 rounded-sm transition-all ${
                            selectedUser?.user_id === u.user_id
                              ? 'bg-blue-500/20 border border-blue-500/40'
                              : 'bg-zinc-900/50 border border-white/5 hover:bg-zinc-900'
                          }`}
                          data-testid={`user-result-${u.user_id}`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-white font-medium">{u.name}</p>
                              <p className="text-zinc-500 text-xs">{u.email}</p>
                              {u.losap_number && (
                                <p className="text-zinc-600 text-xs font-mono">LOSAP: {u.losap_number}</p>
                              )}
                            </div>
                            {getAdminLevelBadge(u.admin_level)}
                          </div>
                        </button>
                      ))
                    ) : userSearch && !searching ? (
                      <p className="text-zinc-500 text-sm text-center py-4">No results found</p>
                    ) : (
                      <p className="text-zinc-500 text-sm text-center py-4">Search for members to manage their access levels</p>
                    )}
                  </div>
                </ScrollArea>
              </div>

              {/* User Details & Admin Level Assignment */}
              <div className="lg:col-span-2 space-y-4">
                {selectedUser ? (
                  <div className="control-card p-6">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h3 className="text-xl font-heading font-bold text-white">{selectedUser.name}</h3>
                        <p className="text-zinc-400">{selectedUser.email}</p>
                        {selectedUser.losap_number && (
                          <p className="text-zinc-500 text-sm font-mono mt-1">LOSAP: {selectedUser.losap_number}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-label mb-1">Current Level</p>
                        {getAdminLevelBadge(selectedUser.admin_level)}
                      </div>
                    </div>

                    {/* Station Memberships */}
                    <div className="mb-6 p-4 bg-zinc-900/50 rounded-sm border border-white/5">
                      <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-500" />
                        Station Memberships ({selectedUser.company_ids?.length || 0})
                      </h4>
                      {selectedUser.company_ids?.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {selectedUser.company_ids.map((compId) => {
                            const station = companies.find(c => c.company_id === compId);
                            return (
                              <Badge key={compId} className="bg-blue-500/20 text-blue-400 border-blue-500/30">
                                {station?.name || compId}
                              </Badge>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-zinc-500 text-sm">No station memberships</p>
                      )}
                    </div>

                    {/* Admin Level Assignment */}
                    <div className="border-t border-white/5 pt-6">
                      <h4 className="text-white font-medium mb-4 flex items-center gap-2">
                        <Shield className="w-4 h-4 text-amber-500" />
                        Assign Administrative Level
                      </h4>
                      
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {adminLevels.map((level) => (
                          <button
                            key={level.value}
                            onClick={() => updateUserAdminLevel(selectedUser.user_id, level.value)}
                            disabled={updatingUser || selectedUser.admin_level === level.value}
                            className={`p-4 rounded-sm border transition-all text-left ${
                              selectedUser.admin_level === level.value
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                                : 'bg-zinc-900/50 border-white/5 hover:border-white/20 text-zinc-300 hover:text-white'
                            } ${updatingUser ? 'opacity-50 cursor-not-allowed' : ''}`}
                            data-testid={`assign-level-${level.value}`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium">{level.label}</span>
                              {selectedUser.admin_level === level.value && (
                                <CheckCircle className="w-4 h-4" />
                              )}
                            </div>
                          </button>
                        ))}
                      </div>

                      {/* Level Descriptions */}
                      <div className="mt-6 p-4 bg-zinc-900/50 rounded-sm border border-white/5">
                        <h5 className="text-zinc-400 text-sm font-medium mb-3">Access Level Descriptions</h5>
                        <div className="space-y-2 text-sm">
                          <p><span className="text-red-400 font-medium">County-Wide:</span> <span className="text-zinc-500">Full system access, manage all companies, users, and settings</span></p>
                          <p><span className="text-orange-400 font-medium">District:</span> <span className="text-zinc-500">Manage battalion operations, receive incident notifications</span></p>
                          <p><span className="text-amber-400 font-medium">Station:</span> <span className="text-zinc-500">Manage station apparatus and TV displays</span></p>
                          <p><span className="text-blue-400 font-medium">Officer:</span> <span className="text-zinc-500">Manage apparatus crews and assignments</span></p>
                          <p><span className="text-emerald-400 font-medium">Crew Leader:</span> <span className="text-zinc-500">Receive staffing notifications, manage crew status</span></p>
                          <p><span className="text-zinc-400 font-medium">Member:</span> <span className="text-zinc-500">Join/leave crews, update availability</span></p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="control-card p-12 text-center">
                    <UserCog className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
                    <p className="text-zinc-400">Select a member to view details and manage their access level</p>
                  </div>
                )}

                {/* All Users List */}
                <div className="control-card p-6">
                  <h3 className="text-lg font-heading font-bold text-white mb-4 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-emerald-500" />
                      All Members ({allUsers.length})
                    </span>
                  </h3>
                  
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2">
                      {allUsers.map((u) => (
                        <div
                          key={u.user_id}
                          className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-sm border border-white/5"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center overflow-hidden">
                              {u.picture ? (
                                <img src={u.picture} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <Users className="w-4 h-4 text-zinc-500" />
                              )}
                            </div>
                            <div>
                              <p className="text-white text-sm font-medium">{u.name}</p>
                              <p className="text-zinc-500 text-xs">{u.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {getAdminLevelBadge(u.admin_level)}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedUser(u)}
                              className="text-zinc-400 hover:text-white"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit" className="space-y-6">
            <div className="control-card p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-heading font-bold text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-purple-500" />
                    Role Change Audit Log
                  </h3>
                  <p className="text-zinc-400 text-sm mt-1">
                    Track all admin level changes with timestamps and accountability
                  </p>
                </div>
                <Button
                  onClick={fetchData}
                  variant="outline"
                  className="bg-zinc-800 border-zinc-700"
                >
                  Refresh
                </Button>
              </div>

              {auditLogs.length === 0 ? (
                <div className="text-center py-12">
                  <History className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
                  <p className="text-zinc-400">No audit logs yet</p>
                  <p className="text-zinc-500 text-sm mt-1">Admin level changes will appear here</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {auditLogs.map((log) => (
                      <div
                        key={log.audit_id}
                        className="p-4 bg-zinc-900/50 rounded-sm border border-white/5"
                        data-testid={`audit-log-${log.audit_id}`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-white font-medium">{log.target_user_name}</span>
                              <span className="text-zinc-500 text-sm">({log.target_user_email})</span>
                            </div>
                            
                            <div className="flex items-center gap-2 text-sm">
                              {getAdminLevelBadge(log.previous_level)}
                              <ArrowRight className="w-4 h-4 text-zinc-500" />
                              {getAdminLevelBadge(log.new_level)}
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <p className="text-zinc-500 text-xs">
                              {new Date(log.timestamp).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                            <p className="text-zinc-600 text-xs mt-1">
                              by {log.changed_by_name}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}

              {/* Audit Log Info */}
              <div className="mt-6 p-4 bg-purple-500/10 rounded-sm border border-purple-500/20">
                <h4 className="text-purple-400 font-medium text-sm mb-2">About Audit Logs</h4>
                <ul className="text-zinc-400 text-sm space-y-1">
                  <li>• All admin level changes are automatically recorded</li>
                  <li>• Logs show who made the change and when</li>
                  <li>• Audit history is retained for compliance and accountability</li>
                </ul>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
