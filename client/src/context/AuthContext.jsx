import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/authService';
import shopService from '../services/shopService';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchShopDetails = useCallback(async () => {
    try {
      const response = await shopService.getShop();
      if (response.success && response.data?.shop) {
        setShop(response.data.shop);
      }
    } catch {
      setShop(null);
    }
  }, []);

  const checkAuth = useCallback(async () => {
    setLoading(true);
    try {
      const ownerRes = await authService.getOwnerProfile();
      if (ownerRes.success && ownerRes.data?.owner) {
        setUser(ownerRes.data.owner);
        setRole('owner');
        await fetchShopDetails();
        setLoading(false);
        return;
      }
    } catch {
      try {
        const billingRes = await authService.getBillingProfile();
        if (billingRes.success && billingRes.data?.billingAccount) {
          setUser(billingRes.data.billingAccount);
          setRole('cashier');
          setShop(null);
          setLoading(false);
          return;
        }
      } catch {
      }
    }

    setUser(null);
    setShop(null);
    setRole(null);
    setLoading(false);
  }, [fetchShopDetails]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const loginOwner = async (email, password, captchaPayload, options = {}) => {
    const res = await authService.loginOwner(email, password, captchaPayload);
    if (res.success && res.data?.owner) {
      await fetchShopDetails();
      if (typeof options.beforeCommit === 'function') {
        await options.beforeCommit(res);
      }
      setUser(res.data.owner);
      setRole('owner');
    }
    return res;
  };

  const loginBilling = async (
    billingCode,
    password,
    captchaPayload,
    options = {}
  ) => {
    const res = await authService.loginBilling(
      billingCode,
      password,
      captchaPayload
    );
    if (res.success && res.data?.billingAccount) {
      if (typeof options.beforeCommit === 'function') {
        await options.beforeCommit(res);
      }
      setUser(res.data.billingAccount);
      setRole('cashier');
      setShop(null);
    }
    return res;
  };

  const registerOwner = async (formData) => {
    const res = await authService.registerOwner(formData);
    return res;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setShop(null);
      setRole(null);
    }
  };

  const refreshUser = async () => {
    await checkAuth();
  };

  const updateShopState = (updatedShop) => {
    setShop(updatedShop);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shop,
        role,
        loading,
        isAuthenticated: Boolean(user),
        isOwner: role === 'owner',
        isBilling: role === 'cashier',
        loginOwner,
        loginBilling,
        registerOwner,
        logout,
        refreshUser,
        updateShopState,
        checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
