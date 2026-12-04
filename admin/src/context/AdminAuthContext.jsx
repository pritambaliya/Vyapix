import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import adminAuthService from '../services/adminAuthService';

const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  const verifySession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAuthService.getMe();
      if (res?.success && res?.data?.admin?.role === 'SUPER_ADMIN') {
        setAdmin(res.data.admin);
        return res.data.admin;
      }
      setAdmin(null);
      return null;
    } catch {
      setAdmin(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAdmin(null);
      setLoading(false);
    };
    window.addEventListener('vyapix-admin-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('vyapix-admin-unauthorized', handleUnauthorized);
  }, []);

  const login = async (credentials) => {
    const res = await adminAuthService.login(credentials);
    if (res?.success) {
      await verifySession();
    }
    return res;
  };

  const logout = async () => {
    try {
      await adminAuthService.logout();
    } finally {
      setAdmin(null);
    }
  };

  const updateAdminState = (nextAdmin) => {
    setAdmin(nextAdmin);
  };

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        isAuthenticated: Boolean(admin && admin.role === 'SUPER_ADMIN'),
        login,
        logout,
        verifySession,
        updateAdminState,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
};
