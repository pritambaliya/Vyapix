import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

const THEME_STORAGE_KEY = 'vyapix_theme';

const AUTHENTICATED_APP_PREFIXES = [
  '/dashboard',
  '/billing',
  '/products',
  '/product',
  '/accounts',
  '/activity',
  '/invoices',
  '/profile',
];

const isAuthenticatedAppPath = (pathname = '/') =>
  AUTHENTICATED_APP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

const ThemeContext = createContext(null);

const getInitialTheme = () => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
};

export const ThemeProvider = ({ children }) => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { pathname } = useLocation();
  const [preferredTheme, setPreferredTheme] = useState(getInitialTheme);

  // Public pages (Login, Register, Home, About, Pricing, etc.) always stay Light Mode.
  // Allow pre-paint dark state to hold on app routes only while session verification is in flight.
  const isAppThemeScope = Boolean(
    isAuthenticatedAppPath(pathname) && (isAuthenticated || authLoading)
  );
  const effectiveTheme = isAppThemeScope ? preferredTheme : 'light';

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveTheme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      root.style.colorScheme = 'light';
    }
  }, [effectiveTheme]);

  const setTheme = useCallback((nextTheme) => {
    const normalized = nextTheme === 'dark' ? 'dark' : 'light';
    setPreferredTheme(normalized);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferredTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: effectiveTheme,
        preferredTheme,
        isDark: effectiveTheme === 'dark',
        isThemeScopeActive: isAppThemeScope,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export default ThemeContext;
