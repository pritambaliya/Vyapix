import { Outlet } from 'react-router-dom';
import PublicNavbar from './PublicNavbar';
import PublicFooter from './PublicFooter';
import AdvertisementBanner from '../ads/AdvertisementBanner';

export const PublicLayout = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-orange-600 selection:text-white transition-colors duration-150">
      <PublicNavbar />
      <AdvertisementBanner placement="top_banner" />
      <main className="flex-1">
        {children || <Outlet />}
      </main>
      <AdvertisementBanner placement="public_footer" />
      <PublicFooter />
    </div>
  );
};

export default PublicLayout;
