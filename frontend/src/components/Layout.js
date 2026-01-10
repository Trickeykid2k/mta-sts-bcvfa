import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useWebSocket } from '@/context/WebSocketContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Sheet, 
  SheetContent, 
  SheetTrigger 
} from '@/components/ui/sheet';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  Shield, LayoutDashboard, Building2, Bell, FileText, 
  Settings, User, LogOut, Menu, Wifi, WifiOff, ChevronDown,
  Tv, Users, Globe
} from 'lucide-react';

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { connected } = useWebSocket();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const adminLevelDisplay = {
    county_wide: { label: 'County Admin', color: 'text-red-400' },
    district: { label: 'District Admin', color: 'text-orange-400' },
    station: { label: 'Station Admin', color: 'text-amber-400' },
    officer: { label: 'Officer', color: 'text-blue-400' },
    crew_leader: { label: 'Crew Leader', color: 'text-emerald-400' },
    member: { label: 'Member', color: 'text-zinc-400' },
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/pass-on-logs', label: 'Pass-On Logs', icon: FileText },
    { path: '/notifications', label: 'Notifications', icon: Bell },
  ];

  // Add admin link for station+ level
  if (['county_wide', 'district', 'station'].includes(user?.admin_level)) {
    navItems.push({ path: '/admin', label: 'Admin', icon: Settings });
  }

  // Add global admin link for county_wide only
  if (user?.admin_level === 'county_wide') {
    navItems.push({ path: '/global-admin', label: 'Global Admin', icon: Globe });
  }

  const renderNavItem = (item, mobile = false) => {
    const isActive = location.pathname === item.path;
    const Icon = item.icon;
    return (
      <NavLink
        key={item.path}
        to={item.path}
        onClick={() => mobile && setMobileMenuOpen(false)}
        className={`flex items-center gap-3 px-4 py-3 rounded-sm transition-all ${
          isActive
            ? 'bg-red-500/10 text-red-400 border-l-2 border-red-500'
            : 'text-zinc-400 hover:text-white hover:bg-white/5'
        }`}
      >
        <Icon className="w-5 h-5" />
        <span className="font-medium">{item.label}</span>
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-[#09090b]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex flex-col flex-1 bg-zinc-900/50 border-r border-white/5">
          {/* Logo */}
          <div className="flex items-center gap-3 px-6 py-5 border-b border-white/5">
            <div className="w-10 h-10 rounded-sm bg-red-600 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-heading font-bold text-white">BCVFA</h1>
              <p className="text-xs text-zinc-500 font-mono">STAFFING</p>
            </div>
          </div>

          {/* Connection Status */}
          <div className="px-6 py-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              {connected ? (
                <>
                  <div className="live-dot" />
                  <span className="text-xs text-emerald-400 font-mono">LIVE</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-rose-400" />
                  <span className="text-xs text-rose-400 font-mono">OFFLINE</span>
                </>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => renderNavItem(item, false))}
          </nav>

          {/* User Menu */}
          <div className="p-4 border-t border-white/5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="w-full flex items-center gap-3 p-3 rounded-sm hover:bg-white/5 transition-colors">
                  <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center overflow-hidden">
                    {user?.picture ? (
                      <img src={user.picture} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-5 h-5 text-zinc-400" />
                    )}
                  </div>
                  <div className="flex-1 text-left">
                    <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                    <p className={`text-xs font-medium ${adminLevelDisplay[user?.admin_level]?.color || 'text-zinc-500'}`}>
                      {adminLevelDisplay[user?.admin_level]?.label || user?.admin_level}
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-zinc-500" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 bg-zinc-900 border-zinc-800" align="end">
                <DropdownMenuItem onClick={() => navigate('/profile')} className="cursor-pointer">
                  <User className="w-4 h-4 mr-2" />
                  Profile
                </DropdownMenuItem>
                {user?.admin_level === 'county_wide' && (
                  <>
                    <DropdownMenuSeparator className="bg-zinc-800" />
                    <DropdownMenuItem onClick={() => navigate('/global-admin')} className="cursor-pointer">
                      <Globe className="w-4 h-4 mr-2" />
                      Global Admin
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator className="bg-zinc-800" />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-rose-400">
                  <LogOut className="w-4 h-4 mr-2" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-zinc-900/95 backdrop-blur border-b border-white/5">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-red-600 flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <span className="font-heading font-bold text-white">BCVFA</span>
          </div>

          <div className="flex items-center gap-3">
            {connected ? (
              <div className="live-dot" />
            ) : (
              <WifiOff className="w-4 h-4 text-rose-400" />
            )}

            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="text-zinc-400">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 bg-zinc-900 border-zinc-800 p-0">
                <div className="flex flex-col h-full">
                  {/* User Info */}
                  <div className="p-4 border-b border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-sm bg-zinc-800 flex items-center justify-center overflow-hidden">
                        {user?.picture ? (
                          <img src={user.picture} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-6 h-6 text-zinc-400" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-white">{user?.name}</p>
                        <p className={`text-xs font-medium mt-1 ${adminLevelDisplay[user?.admin_level]?.color || 'text-zinc-400'}`}>
                          {adminLevelDisplay[user?.admin_level]?.label || user?.admin_level}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Nav */}
                  <nav className="flex-1 p-3 space-y-1">
                    {navItems.map((item) => renderNavItem(item, true))}
                  </nav>

                  {/* Logout */}
                  <div className="p-4 border-t border-white/5">
                    <Button
                      onClick={handleLogout}
                      variant="outline"
                      className="w-full bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Log out
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-zinc-900/95 backdrop-blur border-t border-white/5 mobile-nav">
        <div className="flex items-center justify-around py-2">
          {navItems.slice(0, 4).map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center gap-1 px-3 py-2 ${
                  isActive ? 'text-red-400' : 'text-zinc-500'
                }`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 lg:pt-0 pb-20 lg:pb-0">
        <div className="max-w-[1600px] mx-auto p-4 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
