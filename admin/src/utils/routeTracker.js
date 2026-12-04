const ADMIN_LAST_VALID_ROUTE_KEY = 'vyapix_admin_last_valid_route';

const ADMIN_PROTECTED_ROUTES = new Set([
  '/overview',
  '/ad-control',
  '/shop-ads',
  '/advertisements',
  '/adsense',
  '/analytics',
  '/advertisers',
  '/activity-logs',
  '/settings',
  '/profile',
]);

export const isSafeAdminPath = (rawPath = '') => {
  if (typeof rawPath !== 'string') return false;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;
  return true;
};

const stripQueryAndHash = (fullPath = '') => fullPath.split(/[?#]/)[0] || '/';

export const isValidAdminProtectedRoute = (fullPath) => {
  if (!isSafeAdminPath(fullPath)) return false;
  const pathname = stripQueryAndHash(fullPath);
  return ADMIN_PROTECTED_ROUTES.has(pathname);
};

export const saveLastValidAdminRoute = (fullPath, isAuthenticated) => {
  if (!isAuthenticated || !isValidAdminProtectedRoute(fullPath)) return;
  try {
    sessionStorage.setItem(ADMIN_LAST_VALID_ROUTE_KEY, fullPath);
  } catch {
  }
};

export const getSafeAdminFallbackRoute = (currentFullPath, isAuthenticated) => {
  if (!isAuthenticated) return '/login';
  try {
    const saved = sessionStorage.getItem(ADMIN_LAST_VALID_ROUTE_KEY) || '';
    if (saved && saved !== currentFullPath && isValidAdminProtectedRoute(saved)) {
      return saved;
    }
  } catch {
  }
  return '/overview';
};
