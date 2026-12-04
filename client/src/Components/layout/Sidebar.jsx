import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  FileText,
  Users,
  Activity,
  Settings,
  LogOut,
  X,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import BrandLogo from '../common/BrandLogo';
import ConfirmModal from '../common/ConfirmModal';

export const Sidebar = ({ isOpen, onClose }) => {
  const { user, shop, isOwner, logout } = useAuth();
  const { info, error: toastError } = useToast();
  const location = useLocation();

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleOpenLogoutModal = () => {
    setIsLogoutModalOpen(true);
  };

  const handleCloseLogoutModal = () => {
    if (loggingOut) return;
    setIsLogoutModalOpen(false);
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      setIsLogoutModalOpen(false);
      onClose?.();
      info('You have been logged out.');
    } catch (err) {
      console.error('Logout failed:', err);
      toastError(err?.message || 'Logout failed. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  };

  const navItems = isOwner
    ? [
        {
          name: 'Dashboard',
          path: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          name: 'POS Billing',
          path: '/billing',
          icon: ShoppingCart,
        },
        {
          name: 'Products & Inventory',
          path: '/products',
          icon: Package,
        },
        {
          name: 'Invoices',
          path: '/invoices',
          icon: FileText,
        },
        {
          name: 'Sub-Accounts',
          path: '/accounts',
          icon: Users,
        },
        {
          name: 'Audit Activity',
          path: '/activity',
          icon: Activity,
        },
        {
          name: 'Store Settings',
          path: '/profile',
          icon: Settings,
        },
      ]
    : [
        {
          name: 'POS Billing',
          path: '/billing',
          icon: ShoppingCart,
        },
        {
          name: 'My Invoices',
          path: '/invoices',
          icon: FileText,
        },
        {
          name: 'Operator Profile',
          path: '/profile',
          icon: Settings,
        },
      ];

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white text-slate-700 dark:border-[#303030] dark:bg-[#181818] dark:text-[#d4d4d4]">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-[#303030]">
        <div className="flex min-w-0 items-center gap-2.5">
          {shop?.logo?.url ? (
            <img
              src={shop.logo.url}
              alt={shop.shopName || 'Store logo'}
              className="h-8 w-8 shrink-0 rounded-md border border-slate-200 bg-white object-contain p-0.5 dark:border-[#383838]"
            />
          ) : (
            <BrandLogo size="xs" showText={false} />
          )}

          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-[#f5f5f5]">
              {shop?.shopName || 'Vyapix ERP'}
            </h1>

            <p className="truncate text-[11px] font-medium text-slate-500 dark:text-[#9ca3af]">
              {isOwner
                ? 'Store Administrator'
                : `Cashier (${user?.billingCode || 'Operator'})`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#9ca3af] dark:hover:bg-[#242424] dark:hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Main navigation"
      >
        <div className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#9ca3af]">
          Main Menu
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isProductSubRoute =
            item.path === '/products' &&
            (location.pathname === '/product' ||
              location.pathname.startsWith('/product/'));

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard'}
              onClick={() => {
                if (window.innerWidth < 1024) {
                  onClose?.();
                }
              }}
              className={({ isActive }) => {
                const active = isActive || isProductSubRoute;
                return `group flex items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 dark:focus-visible:ring-emerald-500 dark:focus-visible:ring-offset-[#181818] ${
                  active
                    ? 'bg-emerald-50 font-semibold text-emerald-700 dark:!bg-emerald-500/15 dark:!text-emerald-400'
                    : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#d4d4d4] dark:hover:bg-[#242424] dark:hover:text-white'
                }`;
              }}
            >
              {({ isActive }) => {
                const active = isActive || isProductSubRoute;
                return (
                  <>
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                        active
                          ? 'text-emerald-600 dark:!text-emerald-400'
                          : 'text-slate-500 group-hover:text-slate-800 dark:text-[#9ca3af] dark:group-hover:text-white'
                      }`}
                    />

                    <span
                      className={`truncate ${
                        active ? 'text-emerald-700 dark:!text-emerald-400' : ''
                      }`}
                    >
                      {item.name}
                    </span>

                    {active && (
                      <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-6   00 dark:!bg-emerald-400" />
                    )}
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-slate-200 p-3 dark:border-[#303030]">
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 dark:border-[#303030] dark:bg-[#222222]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-orange-100 text-xs font-bold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
              {(
                user?.name ||
                user?.employeeName ||
                'U'
              )
                .charAt(0)
                .toUpperCase()}
            </div>

            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-[#f5f5f5]">
                {user?.name || user?.employeeName || 'User'}
              </p>

              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#9ca3af]">
                {isOwner ? 'Store Owner' : 'Cashier'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenLogoutModal}
            className="shrink-0 rounded-md p-1.5 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40 dark:text-[#9ca3af] dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      <div
        className={`fixed inset-0 z-50 lg:hidden ${
          isOpen
            ? 'pointer-events-auto visible'
            : 'pointer-events-none invisible'
        }`}
        aria-hidden={!isOpen}
      >
        <button
          type="button"
          className={`absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-200 ${
            isOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={onClose}
          aria-label="Close navigation menu"
          tabIndex={isOpen ? 0 : -1}
        />

        <div
          className={`absolute inset-y-0 left-0 w-64 max-w-[85vw] shadow-2xl transition-transform duration-200 ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </div>
      </div>

      <ConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={handleCloseLogoutModal}
        onConfirm={handleConfirmLogout}
        title="Confirm Logout"
        message="Are you sure you want to log out?"
        confirmText="Logout"
        cancelText="Cancel"
        variant="danger"
        loading={loggingOut}
        zIndexClass="z-[160]"
      />
    </>
  );
};

export default Sidebar;
