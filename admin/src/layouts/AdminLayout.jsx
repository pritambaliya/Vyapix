import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Store,
  Sun,
  X,
} from 'lucide-react';
import AdminLogo from '../assets/AdminLogo';
import ConfirmationModal from '../components/ConfirmationModal';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import adminPlatformService from '../services/adminPlatformService';
import { formatDateTime } from '../utils/formatters';

const NAV_ITEMS = [
  { name: 'Overview', path: '/overview', icon: LayoutDashboard },
  { name: 'Ad Control Center', path: '/ad-control', icon: SlidersHorizontal },
  { name: 'Shop Ad Control', path: '/shop-ads', icon: Store },
  { name: 'Advertisements', path: '/advertisements', icon: Megaphone },
  { name: 'Google AdSense', path: '/adsense', icon: Globe },
  { name: 'Analytics', path: '/analytics', icon: BarChart3 },
  { name: 'Advertisers', path: '/advertisers', icon: Briefcase },
  { name: 'Activity Logs', path: '/activity-logs', icon: Activity },
  { name: 'Settings', path: '/settings', icon: Settings },
  { name: 'Profile & Security', path: '/profile', icon: Shield },
];

const ROUTE_TITLES = Object.fromEntries(NAV_ITEMS.map((item) => [item.path, item.name]));

export const AdminLayout = () => {
  const { admin, logout } = useAdminAuth();
  const { theme, setTheme } = useTheme();
  const { success, error } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState([]);
  const [quickQuery, setQuickQuery] = useState('');

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const loadNotifications = async () => {
    try {
      const res = await adminPlatformService.getActivityLogs({ page: 1, limit: 5 });
      if (res?.success) {
        setRecentNotifs(res.data?.logs || []);
      }
    } catch {
    }
  };

  const handleToggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setProfileMenuOpen(false);
    if (next) loadNotifications();
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    navigate(`/advertisements?search=${encodeURIComponent(q)}`);
    setQuickQuery('');
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      success('Signed out securely');
      navigate('/login', { replace: true });
    } catch (err) {
      error(err?.message || 'Logout failed');
    } finally {
      setLoggingOut(false);
    }
  };

  const currentPageName = ROUTE_TITLES[location.pathname] || 'Console';

  const renderSidebarInner = (isMobileDrawer = false) => (
    <div className="flex h-full flex-col bg-[#0f172a] text-slate-200 dark:bg-[#090d14]">
      <div className="flex h-15 items-center justify-between border-b border-slate-800 px-4">
        <Link to="/overview" className="min-w-0">
          <AdminLogo collapsed={collapsed && !isMobileDrawer} />
        </Link>

        {!isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setCollapsed((p) => !p)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:inline-flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              title={collapsed && !isMobileDrawer ? item.name : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] transition-colors ${
                  isActive
                    ? 'bg-orange-600 font-semibold text-white shadow-xs'
                    : 'font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                    }`}
                  />
                  {(!collapsed || isMobileDrawer) && <span className="truncate">{item.name}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b0f17] dark:text-slate-100">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarInner(false)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div className="fixed inset-0 bg-slate-950/60" />
          <div
            className="relative z-10 h-full w-64 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarInner(true)}
          </div>
        </div>
      )}

      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-[#252f42] dark:bg-[#131926]">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-xs sm:flex">
              <Link
                to="/overview"
                className="font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Vyapix Admin
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {currentPageName}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <form onSubmit={handleQuickSearch} className="hidden md:block">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Jump to ads or advertisers..."
                  aria-label="Global quick search"
                  className="h-8 w-56 rounded-md border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100 dark:focus:bg-[#131926]"
                />
              </div>
            </form>

            <div className="flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5 dark:border-[#334155] dark:bg-[#1c2434]">
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-label="Light theme"
                aria-pressed={theme === 'light'}
                className={`rounded p-1.5 transition-colors ${
                  theme === 'light'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-label="Dark theme"
                aria-pressed={theme === 'dark'}
                className={`rounded p-1.5 transition-colors ${
                  theme === 'dark'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={handleToggleNotifications}
                aria-label="Recent notifications"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:border-orange-400 hover:text-orange-600 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-300"
              >
                <Bell className="h-4 w-4" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-200 bg-white p-3 shadow-xl dark:border-[#252f42] dark:bg-[#131926]">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Recent Audit Events
                    </span>
                    <Link
                      to="/activity-logs"
                      className="text-[11px] font-semibold text-orange-600 hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  {recentNotifs.length > 0 ? (
                    <div className="divide-y divide-slate-100 dark:divide-[#252f42]">
                      {recentNotifs.map((n) => (
                        <div key={n._id} className="py-2 text-xs">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {n.description}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No recent administrative events.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((p) => !p);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-left hover:border-slate-300 dark:border-[#334155] dark:bg-[#1c2434]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded bg-orange-600 text-[11px] font-bold text-white">
                  {String(admin?.name || 'S').charAt(0).toUpperCase()}
                </span>
                <span className="hidden text-xs font-semibold text-slate-800 sm:inline dark:text-slate-100">
                  {admin?.name || 'Super Admin'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-lg border border-slate-200 bg-white py-1 shadow-xl dark:border-[#252f42] dark:bg-[#131926]">
                  <div className="border-b border-slate-100 px-3.5 py-2.5 dark:border-[#252f42]">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {admin?.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {admin?.email || 'Environment Authenticated'}
                    </p>
                    <span className="mt-1 inline-block rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:bg-orange-500/15 dark:text-orange-400">
                      {admin?.role}
                    </span>
                  </div>
                  <Link
                    to="/profile"
                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-[#1c2434]"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Profile & Security
                  </Link>
                  <button
                    type="button"
                    onClick={() => setLogoutModalOpen(true)}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      <ConfirmationModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out of Vyapix Admin"
        message="This will end and invalidate your active Super Admin session."
        confirmText="Logout"
        variant="danger"
        loading={loggingOut}
      />
    </div>
  );
};

export default AdminLayout;
