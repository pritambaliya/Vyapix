import { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  getSafeFallbackClientRoute,
  saveLastValidClientRoute,
} from "../utils/routeTracker";

import PublicLayout from "../Components/layout/PublicLayout";
import AppLayout from "../Components/layout/AppLayout";

import HomePage from "../pages/public/HomePage";
import AboutUsPage from "../pages/public/AboutUsPage";
import ContactUsPage from "../pages/public/ContactUsPage";

import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";

import FeatureDetails from "../pages/feature/FeatureDetails";
import SolutionDetails from "../pages/solution/SolutionDetails";
import PricingPage from "../pages/pricing/PricingPage";

import DashboardPage from "../pages/dashboard/DashboardPage";
import PosBillingPage from "../pages/billing/PosBillingPage";
import ProductsPage from "../pages/products/ProductsPage";
import ProductCreatePage from "../pages/products/ProductCreatePage";
import ArchivedItemsPage from "../pages/products/ArchivedItemsPage";

import InvoiceDetailPage from "../pages/invoices/InvoiceDetailPage";
import InvoicesPage from "../pages/invoices/InvoicesPage";

import SubAccountsPage from "../pages/accounts/SubAccountsPage";
import ActivityPage from "../pages/activity/ActivityPage";
import ProfilePage from "../pages/profile/ProfilePage";

const getHomeRoute = (role) => {
  switch (role) {
    case "owner":
      return "/dashboard";

    case "cashier":
      return "/billing";

    case "billing":
      return "/billing";

    default:
      return "/login";
  }
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#121212]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-100 border-t-orange-600" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getHomeRoute(role)} replace />;
  }

  return children;
};

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#121212]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-100 border-t-orange-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={getHomeRoute(role)} replace />;
  }

  return children;
};

const ClientRouteTracker = () => {
  const { pathname, search } = useLocation();
  const { isAuthenticated, role, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    saveLastValidClientRoute(`${pathname}${search}`, isAuthenticated, role);
  }, [pathname, search, isAuthenticated, role, loading]);

  return null;
};

const ClientNotFoundRedirect = () => {
  const { pathname, search } = useLocation();
  const { isAuthenticated, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#121212]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-100 border-t-orange-600" />
      </div>
    );
  }

  const target = getSafeFallbackClientRoute(`${pathname}${search}`, isAuthenticated, role);
  return <Navigate to={target} replace />;
};

const AppRoutes = () => {
  return (
    <>
      <ClientRouteTracker />
      <Routes>

<Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutUsPage />} />
        <Route path="/contact" element={<ContactUsPage />} />
      </Route>

<Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />

      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        }
      />

      <Route
        path="/forgot-password"
        element={
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        }
      />

<Route
        path="/features/:featureName"
        element={<FeatureDetails />}
      />

      <Route
        path="/solutions/:solutionName"
        element={<SolutionDetails />}
      />

      <Route path="/pricing" element={<PricingPage />} />

<Route element={<AppLayout />}>

<Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />

<Route
          path="/billing"
          element={
            <ProtectedRoute allowedRoles={["owner", "cashier"]}>
              <PosBillingPage />
            </ProtectedRoute>
          }
        />

<Route
          path="/products"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ProductsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/products/archived"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ArchivedItemsPage />
            </ProtectedRoute>
          }
        />

<Route
          path="/product/create"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ProductCreatePage />
            </ProtectedRoute>
          }
        />

<Route
          path="/product/create/:categorySlug"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ProductCreatePage />
            </ProtectedRoute>
          }
        />

<Route
          path="/product/create/:categorySlug/:mainProductSlug"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ProductCreatePage />
            </ProtectedRoute>
          }
        />

<Route
          path="/product/create/:categorySlug/:mainProductSlug/:brandProductSlug"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ProductCreatePage />
            </ProtectedRoute>
          }
        />

<Route
          path="/product/details"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ProductCreatePage />
            </ProtectedRoute>
          }
        />

<Route
          path="/accounts"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <SubAccountsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/activity"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <ActivityPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/invoices"
          element={
            <ProtectedRoute allowedRoles={["owner", "cashier"]}>
              <InvoicesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/invoices/:id"
          element={
            <ProtectedRoute allowedRoles={["owner", "cashier"]}>
              <InvoiceDetailPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={["owner", "cashier"]}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

      </Route>

<Route
        path="*"
        element={<ClientNotFoundRedirect />}
      />

    </Routes>
    </>
  );
};

export default AppRoutes;