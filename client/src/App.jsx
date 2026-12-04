import { BrowserRouter } from 'react-router-dom';

import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { FullscreenProvider } from './context/FullscreenContext';
import { ThemeProvider } from './context/ThemeContext';

import AppRoutes from './routes/AppRoutes';

import CookieConsent from './Components/common/CookieConsent';
import ScrollToTop from './Components/common/ScrollToTop';
import AdvertisementBanner from './Components/ads/AdvertisementBanner';

import ConfirmDialog from './Components/common/ConfirmDialog';
import ToastContainer from './Components/common/ToastContainer';

import { HelmetProvider } from 'react-helmet-async';

function App() {
  return (
    <HelmetProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ThemeProvider>
              <FullscreenProvider>
                <ScrollToTop />
                <AppRoutes />
                <AdvertisementBanner placement="bottom_sticky" />
                <CookieConsent />
              </FullscreenProvider>
              <ToastContainer />
              <ConfirmDialog />
            </ThemeProvider>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </HelmetProvider>
  );
}

export default App;