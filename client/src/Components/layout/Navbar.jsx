import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, ShoppingCart, Clock, Maximize2, Sun, Moon } from 'lucide-react';

import Breadcrumbs from './Breadcrumbs';
import Button from '../common/Button';
import { useFullscreen } from '../../context/FullscreenContext';
import { useTheme } from '../../context/ThemeContext';
import { formatTime } from '../../utils/formatters';

export const Navbar = ({ onOpenSidebar }) => {
  const { enterFullscreen } = useFullscreen();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-[#303030] dark:bg-[#181818]">
      <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#b0b0b0] dark:hover:bg-[#242424] dark:hover:text-white lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Breadcrumbs />
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium tabular-nums text-slate-700 sm:flex dark:border-[#303030] dark:bg-[#242424] dark:text-[#d4d4d4]">
            <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-[#9ca3af]" />
            <span>{formatTime(currentTime)}</span>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/billing')}
            icon={ShoppingCart}
          >
            <span className="hidden sm:inline">POS Terminal</span>
            <span className="sm:hidden">POS</span>
          </Button>

          <div
            role="group"
            aria-label="Theme mode"
            className="flex h-8.5 items-center gap-0.5 rounded-md border border-slate-300 bg-slate-100 p-0.5 dark:border-[#383838] dark:bg-[#242424]"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              title="Light Mode"
              aria-label="Light Mode"
              aria-pressed={theme === 'light'}
              className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
                theme === 'light'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#b0b0b0] dark:hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              title="Dark Mode"
              aria-label="Dark Mode"
              aria-pressed={theme === 'dark'}
              className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
                theme === 'dark'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#b0b0b0] dark:hover:text-white'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={enterFullscreen}
            title="Enter Fullscreen Mode"
            aria-label="Enter Fullscreen Mode"
            className="flex h-8.5 w-8.5 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4] dark:hover:border-orange-500/60 dark:hover:bg-orange-500/15 dark:hover:text-orange-400"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
