import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ReceiptText,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

import { CardSkeleton } from '../../Components/common/Skeleton';
import SEO from '../../Components/common/SEO';
import { useAuth } from '../../context/AuthContext';
import dashboardService from '../../services/dashboardService';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

import DashboardHeader from './components/DashboardHeader';
import KpiCards from './components/KpiCards';
import SalesOverviewChart from './components/SalesOverviewChart';
import CounterCashierSection from './components/CounterCashierSection';
import InventoryInsightsSection from './components/InventoryInsightsSection';
import ActivityAndAlertsSection from './components/ActivityAndAlertsSection';

export const DashboardPage = () => {
  const { user, shop, isOwner } = useAuth();
  const navigate = useNavigate();

  const [range, setRange] = useState('last7');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const requestSeqRef = useRef(0);

  const fetchOverview = useCallback(
    async (activeRange = range, start = customStart, end = customEnd) => {
      if (!isOwner) return;

      const requestId = ++requestSeqRef.current;
      setLoading(true);
      setError('');

      try {
        const params = { range: activeRange };
        if (activeRange === 'custom' && start && end) {
          params.startDate = start;
          params.endDate = end;
        }

        const res = await dashboardService.getOverview(params);
        if (requestId === requestSeqRef.current) {
          setOverview(res?.data || null);
        }
      } catch (err) {
        console.error('Failed to load dashboard overview:', err);
        if (requestId === requestSeqRef.current) {
          setError(
            err?.response?.data?.message ||
              'Unable to load dashboard analytics. Please try again.'
          );
        }
      } finally {
        if (requestId === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [isOwner, range, customStart, customEnd]
  );

  useEffect(() => {
    if (range !== 'custom') {
      fetchOverview(range);
    }
  }, [range, fetchOverview]);

  const handleRangeChange = (nextRange) => {
    setRange(nextRange);
  };

  const handleApplyCustomRange = () => {
    if (!customStart || !customEnd) return;
    fetchOverview('custom', customStart, customEnd);
  };

  const recentTransactions = (overview?.recentActivity?.invoices || []).slice(0, 5);
  const lowStockList = (overview?.inventory?.lowStockItems || []).slice(0, 5);

  return (
    <div className="min-h-full space-y-5 overflow-x-hidden text-slate-900 dark:text-[#f5f5f5]">
      <SEO
        title="Dashboard | Vyapix"
        description="Business overview — sales, orders, profit, recent transactions, and low stock alerts."
        path="/dashboard"
        noIndex={true}
      />

      <DashboardHeader
        shopName={shop?.shopName}
        ownerName={user?.name}
        range={range}
        onRangeChange={handleRangeChange}
        customStart={customStart}
        customEnd={customEnd}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        onApplyCustomRange={handleApplyCustomRange}
        loading={loading}
        onRefresh={() => fetchOverview(range, customStart, customEnd)}
        onNewSale={() => navigate('/billing')}
        onAddProduct={() => navigate('/product/create')}
      />

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-white p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-[#1e1e1e] dark:text-rose-400">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchOverview(range, customStart, customEnd)}
            className="rounded-md bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !overview ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <CardSkeleton key={idx} />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white dark:border-[#303030] dark:bg-[#1e1e1e]" />
        </div>
      ) : (
        overview && (
          <div className="space-y-5">
            <KpiCards kpis={overview.kpis} />

            <SalesOverviewChart
              salesAnalytics={overview.salesAnalytics}
              dateRange={overview.dateRange}
            />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 dark:border-[#303030] dark:bg-[#1e1e1e]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                      <ReceiptText className="h-4 w-4" />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-[#f5f5f5]">
                      Recent Transactions
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/invoices')}
                    className="text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    View All →
                  </button>
                </div>

                {recentTransactions.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-[#2c2c2c]">
                    {recentTransactions.map((inv) => (
                      <div
                        key={inv.id}
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-[#242424]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="tabular-nums text-sm font-semibold text-slate-900 dark:text-[#f5f5f5]">
                              #{inv.invoiceNumber}
                            </p>
                            <span
                              className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium capitalize ${
                                inv.status === 'refunded'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-[#b0b0b0]">
                            {inv.counterName || 'Owner Desk'} •{' '}
                            {formatDateTime(inv.createdAt)}
                          </p>
                        </div>

                        <p className="shrink-0 tabular-nums text-sm font-semibold text-slate-900 dark:text-[#f5f5f5]">
                          {formatCurrency(inv.grandTotal)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-[#9ca3af]">
                    No recent transactions found.
                  </div>
                )}
              </section>

              <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 dark:border-[#303030] dark:bg-[#1e1e1e]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-[#f5f5f5]">
                      Low Stock Products
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/products?filter=lowStock')}
                    className="text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    View All →
                  </button>
                </div>

                {lowStockList.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-[#2c2c2c]">
                    {lowStockList.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.variantName || idx}`}
                        onClick={() => navigate('/products')}
                        className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-[#242424]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-[#f5f5f5]">
                            {item.productName}
                          </p>
                          <p className="mt-0.5 tabular-nums text-xs text-slate-500 dark:text-[#b0b0b0]">
                            {item.variantName || 'Loose'} • Limit:{' '}
                            {item.lowStockLimit} {item.unit}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 tabular-nums">
                          <span className="text-xs font-semibold text-slate-800 dark:text-[#e5e5e5]">
                            {item.currentStock} {item.unit}
                          </span>
                          <span
                            className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${
                              item.status === 'out_of_stock'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {item.status === 'out_of_stock'
                              ? 'Out of Stock'
                              : 'Low'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs text-emerald-600">
                    All active products and variants are well stocked.
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-5">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowMore((prev) => !prev)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4] dark:hover:border-orange-500/60 dark:hover:bg-orange-500/15 dark:hover:text-orange-400"
                >
                  {showMore ? (
                    <>
                      <ChevronUp className="h-4 w-4 text-orange-500" />
                      Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4 text-orange-500" />
                      Show More
                    </>
                  )}
                </button>
              </div>

              {showMore && (
                <div className="space-y-5">
                  <CounterCashierSection
                    counters={overview.counters}
                    cashiers={overview.cashiers}
                  />
                  <InventoryInsightsSection inventory={overview.inventory} />
                  <ActivityAndAlertsSection
                    alerts={overview.alerts}
                    recentActivity={overview.recentActivity}
                  />
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
};

export default DashboardPage;
