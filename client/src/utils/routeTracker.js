const LAST_VALID_ROUTE_KEY = 'vyapix_last_valid_route';

const PUBLIC_CONTENT_EXACT = new Set(['/', '/about', '/contact', '/pricing']);
const AUTH_ONLY_EXACT = new Set(['/login', '/register', '/forgot-password']);
const OWNER_EXACT = new Set([
  '/dashboard',
  '/billing',
  '/products',
  '/products/archived',
  '/product/create',
  '/product/details',
  '/accounts',
  '/activity',
  '/invoices',
  '/profile',
]);
const CASHIER_EXACT = new Set(['/billing', '/invoices', '/profile']);

export const isSafeInternalPath = (rawPath = '') => {
  if (typeof rawPath !== 'string') return false;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return false;
  return true;
};

const stripQueryAndHash = (fullPath = '') => fullPath.split(/[?#]/)[0] || '/';

const matchesClientDynamicRoute = (pathname, isAuthenticated, role) => {
  if (/^\/features\/[^/]+$/.test(pathname)) return true;
  if (/^\/solutions\/[^/]+$/.test(pathname)) return true;

  if (!isAuthenticated) return false;

  if (/^\/invoices\/[^/]+$/.test(pathname)) {
    return role === 'owner' || role === 'cashier' || role === 'billing';
  }

  if (/^\/product\/create(\/[^/]+){1,3}$/.test(pathname)) {
    return role === 'owner';
  }

  return false;
};

export const isValidClientRouteForState = (fullPath, isAuthenticated, role) => {
  if (!isSafeInternalPath(fullPath)) return false;
  const pathname = stripQueryAndHash(fullPath);

  if (PUBLIC_CONTENT_EXACT.has(pathname)) return true;
  if (AUTH_ONLY_EXACT.has(pathname)) return !isAuthenticated;

  if (isAuthenticated) {
    if (role === 'owner' && OWNER_EXACT.has(pathname)) return true;
    if ((role === 'cashier' || role === 'billing') && CASHIER_EXACT.has(pathname)) return true;
  }

  return matchesClientDynamicRoute(pathname, isAuthenticated, role);
};

export const saveLastValidClientRoute = (fullPath, isAuthenticated, role) => {
  if (!isValidClientRouteForState(fullPath, isAuthenticated, role)) return;
  try {
    sessionStorage.setItem(LAST_VALID_ROUTE_KEY, fullPath);
  } catch {
  }
};

export const getSafeFallbackClientRoute = (currentFullPath, isAuthenticated, role) => {
  try {
    const saved = sessionStorage.getItem(LAST_VALID_ROUTE_KEY) || '';
    if (
      saved &&
      saved !== currentFullPath &&
      isValidClientRouteForState(saved, isAuthenticated, role)
    ) {
      return saved;
    }
  } catch {
  }
  return '/';
};
