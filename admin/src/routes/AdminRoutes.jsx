import React, { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  getSafeAdminFallbackRoute,
  saveLastValidAdminRoute,
} from '../utils/routeTracker';
import AdminLayout from '../layouts/AdminLayout';
import LoginPage from '../pages/LoginPage';
import OverviewPage from '../pages/OverviewPage';
import AdControlCenterPage from '../pages/AdControlCenterPage';
import ShopAdsPage from '../pages/ShopAdsPage';
import AdvertisementsPage from '../pages/AdvertisementsPage';
import AdSensePage from '../pages/AdSensePage';
import AnalyticsPage from '../pages/AnalyticsPage';
import AdvertisersPage from '../pages/AdvertisersPage';
import ActivityLogsPage from '../pages/ActivityLogsPage';
import SettingsPage from '../pages/SettingsPage';
import ProfileSecurityPage from '../pages/ProfileSecurityPage';

const SessionCheckScreen = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 dark:bg-[#0b0f17]">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-orange-200 border-t-orange-600" />
    <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
      Verifying administrator session...
    </p>
  </div>
);

const ProtectedAdminRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAdminAuth();
  if (loading) return <SessionCheckScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
};

const PublicAdminLoginRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAdminAuth();
  if (loading) return <SessionCheckScreen />;
  if (isAuthenticated) return <Navigate to="/overview" replace />;
  return children;
};

const AdminRouteTracker = () => {
  const { pathname, search } = useLocation();
  const { isAuthenticated, loading } = useAdminAuth();

  useEffect(() => {
    if (loading) return;
    saveLastValidAdminRoute(`${pathname}${search}`, isAuthenticated);
  }, [pathname, search, isAuthenticated, loading]);

  return null;
};

const AdminNotFoundRedirect = () => {
  const { pathname, search } = useLocation();
  const { isAuthenticated, loading } = useAdminAuth();

  if (loading) {
    return <SessionCheckScreen />;
  }

  const target = getSafeAdminFallbackRoute(`${pathname}${search}`, isAuthenticated);
  return <Navigate to={target} replace />;
};

export const AdminRoutes = () => {
  return (
    <>
      <AdminRouteTracker />
      <Routes>
      <Route
        path="/login"
        element={
          <PublicAdminLoginRoute>
            <LoginPage />
          </PublicAdminLoginRoute>
        }
      />

      <Route
        element={
          <ProtectedAdminRoute>
            <AdminLayout />
          </ProtectedAdminRoute>
        }
      >
        <Route path="/overview" element={<OverviewPage />} />
        <Route path="/ad-control" element={<AdControlCenterPage />} />
        <Route path="/shop-ads" element={<ShopAdsPage />} />
        <Route path="/advertisements" element={<AdvertisementsPage />} />
        <Route path="/adsense" element={<AdSensePage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/advertisers" element={<AdvertisersPage />} />
        <Route path="/activity-logs" element={<ActivityLogsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/profile" element={<ProfileSecurityPage />} />
      </Route>

      <Route
        path="*"
        element={<AdminNotFoundRedirect />}
      />
    </Routes>
    </>
  );
};

export default AdminRoutes;
