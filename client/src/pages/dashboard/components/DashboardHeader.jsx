import React from 'react';
import { Calendar, RefreshCw, ShoppingCart, Plus } from 'lucide-react';
import Button from '../../../Components/common/Button';

const DATE_RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'custom', label: 'Custom' },
];

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

const DashboardHeader = ({
  shopName,
  ownerName,
  range,
  onRangeChange,
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
  onApplyCustomRange,
  loading,
  onRefresh,
  onNewSale,
  onAddProduct,
}) => {
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 dark:border-[#303030] dark:bg-[#1e1e1e]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#f5f5f5]">
            {getGreeting()}
            {ownerName ? `, ${ownerName.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 sm:text-sm dark:text-[#b0b0b0]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
              {todayLabel}
            </span>
            {shopName && (
              <>
                <span className="text-slate-300 dark:text-[#444444]">•</span>
                <span className="font-medium text-slate-800 dark:text-[#e5e5e5]">{shopName}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4] dark:hover:border-orange-500/60 dark:hover:bg-orange-500/15 dark:hover:text-orange-400"
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-orange-600' : ''}`} />
          </button>

          <Button
            variant="outline"
            size="sm"
            onClick={onAddProduct}
            icon={Plus}
          >
            Add Product
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onNewSale}
            icon={ShoppingCart}
          >
            New Sale
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-200 pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-[#303030]">
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_RANGES.map((item) => {
            const active = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onRangeChange(item.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-orange-600 font-semibold text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 dark:bg-[#242424] dark:text-[#d4d4d4] dark:hover:bg-[#2e2e2e] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {range === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 dark:border-[#383838] dark:bg-[#242424] dark:text-[#f5f5f5]"
              aria-label="Start date"
            />
            <span className="text-xs text-slate-500">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 dark:border-[#383838] dark:bg-[#242424] dark:text-[#f5f5f5]"
              aria-label="End date"
            />
            <Button variant="primary" size="xs" onClick={onApplyCustomRange}>
              Apply
            </Button>
          </div>
        )}
      </div>
    </header>
  );
};

export default DashboardHeader;
