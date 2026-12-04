import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Minimize2 } from 'lucide-react';

import Sidebar from './Sidebar';
import Navbar from './Navbar';
import VyapixAssistant from '../ai/VyapixAssistant';
import AdvertisementBanner from '../ads/AdvertisementBanner';
import { useFullscreen } from '../../context/FullscreenContext';

export const AppLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isFullscreen, highlightRestore, exitFullscreen } = useFullscreen();

  const handleOpenSidebar = () => {
    setSidebarOpen(true);
  };

  const handleCloseSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#121212] dark:text-[#F5F5F5]">
      {!isFullscreen && (
        <Sidebar isOpen={sidebarOpen} onClose={handleCloseSidebar} />
      )}

      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          isFullscreen ? 'pl-0' : 'lg:pl-60'
        }`}
      >
        {!isFullscreen && <Navbar onOpenSidebar={handleOpenSidebar} />}

        {isFullscreen && (
          <div className="fixed right-3 top-3 z-40 flex items-center gap-2">
            {highlightRestore && (
              <span className="rounded-md border border-orange-300 bg-white px-2.5 py-1 text-xs font-semibold text-orange-700 shadow-md dark:border-orange-500/40 dark:bg-[#242424] dark:text-orange-400">
                Exit Fullscreen first
              </span>
            )}
            <button
              type="button"
              onClick={exitFullscreen}
              title="Exit Fullscreen Mode"
              aria-label="Exit Fullscreen Mode"
              className={`flex h-9 w-9 items-center justify-center rounded-md border bg-white shadow-md transition-colors dark:bg-[#242424] ${
                highlightRestore
                  ? 'animate-pulse border-orange-500 bg-orange-50 text-orange-700 ring-4 ring-orange-200'
                  : 'border-slate-300 text-slate-600 hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 dark:border-[#383838] dark:text-[#d4d4d4]'
              }`}
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </div>
        )}

        <main
          className={`flex-1 animate-fade-in ${
            isFullscreen
              ? 'w-full max-w-none p-2 sm:p-3'
              : 'mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8'
          }`}
        >
          {!isFullscreen && <AdvertisementBanner placement="top_banner" />}
          <Outlet />
          {!isFullscreen && <AdvertisementBanner placement="in_content" />}
        </main>
      </div>

      <VyapixAssistant />
    </div>
  );
};

export default AppLayout;
