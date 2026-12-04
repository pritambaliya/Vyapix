import { BrowserRouter } from 'react-router-dom';

import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { FullscreenProvider } from './context/FullscreenContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdDeliveryProvider } from './context/AdDeliveryContext';

import AppRoutes from './routes/AppRoutes';

import CookieConsent from './Components/common/CookieConsent';
import AppErrorBoundary from './Components/common/AppErrorBoundary';
import ScrollToTop from './Components/common/ScrollToTop';
import AdvertisementBanner from './Components/ads/AdvertisementBanner';
import FullscreenInterstitialAd from './Components/ads/FullscreenInterstitialAd';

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
                <AdDeliveryProvider>
                  <ScrollToTop />
                  <AppErrorBoundary>
                    <AppRoutes />
                  </AppErrorBoundary>
                  <AdvertisementBanner placement="bottom_sticky" />
                  <FullscreenInterstitialAd />
                  <CookieConsent />
                </AdDeliveryProvider>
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