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
    <header className="rounded-2xl border border-orange-100 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Welcome & Date */}
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {getGreeting()}
            {ownerName ? `, ${ownerName.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-orange-500" />
              {todayLabel}
            </span>
            {shopName && (
              <>
                <span className="text-slate-300">•</span>
                <span className="font-medium text-slate-700">{shopName}</span>
              </>
            )}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-600 disabled:opacity-50"
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-orange-500' : ''}`} />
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

      {/* Compact Date Filter */}
      <div className="mt-4 flex flex-col gap-2.5 border-t border-orange-50 pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_RANGES.map((item) => {
            const active = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onRangeChange(item.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-orange-500 text-white'
                    : 'bg-orange-50/60 text-slate-600 hover:bg-orange-100/70 hover:text-orange-700'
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
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-orange-500"
              aria-label="Start date"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-orange-500"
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
