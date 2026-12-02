import React, { useState, useEffect, useCallback } from 'react';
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

  const fetchOverview = useCallback(
    async (activeRange = range, start = customStart, end = customEnd) => {
      if (!isOwner) return;

      setLoading(true);
      setError('');

      try {
        const params = { range: activeRange };
        if (activeRange === 'custom' && start && end) {
          params.startDate = start;
          params.endDate = end;
        }

        const res = await dashboardService.getOverview(params);
        setOverview(res?.data || null);
      } catch (err) {
        console.error('Failed to load dashboard overview:', err);
        setError(
          err?.response?.data?.message ||
            'Unable to load dashboard analytics. Please try again.'
        );
      } finally {
        setLoading(false);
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
    <div className="min-h-full space-y-5 overflow-x-hidden rounded-2xl bg-[#FFF7ED] p-3 text-slate-900 sm:p-5">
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-white p-4 text-sm text-rose-700 shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchOverview(range, customStart, customEnd)}
            className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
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
          <div className="h-72 animate-pulse rounded-2xl border border-orange-100 bg-white" />
        </div>
      ) : (
        overview && (
          <div className="space-y-5">
            {/* 4 Essential Summary Cards */}
            <KpiCards kpis={overview.kpis} />

            {/* 1 Clean Sales Chart */}
            <SalesOverviewChart salesAnalytics={overview.salesAnalytics} />

            {/* Core 2-Column Feeds: Recent Transactions (5) & Low Stock Products */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Recent Transactions */}
              <section className="rounded-2xl border border-orange-100 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                      <ReceiptText className="h-4 w-4" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900">
                      Recent Transactions
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/invoices')}
                    className="text-xs font-semibold text-orange-600 hover:underline"
                  >
                    View All →
                  </button>
                </div>

                {recentTransactions.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {recentTransactions.map((inv) => (
                      <div
                        key={inv.id}
                        onClick={() => navigate(`/invoices/${inv.id}`)}
                        className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition-colors hover:bg-orange-50/40"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              #{inv.invoiceNumber}
                            </p>
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                inv.status === 'refunded'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {inv.counterName || 'Owner Desk'} •{' '}
                            {formatDateTime(inv.createdAt)}
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-bold text-slate-900">
                          {formatCurrency(inv.grandTotal)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No recent transactions found.
                  </div>
                )}
              </section>

              {/* Low Stock Products */}
              <section className="rounded-2xl border border-orange-100 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900">
                      Low Stock Products
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/products?filter=lowStock')}
                    className="text-xs font-semibold text-orange-600 hover:underline"
                  >
                    View All →
                  </button>
                </div>

                {lowStockList.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {lowStockList.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.variantName || idx}`}
                        onClick={() => navigate('/products')}
                        className="flex cursor-pointer items-center justify-between gap-3 py-2.5 transition-colors hover:bg-orange-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.productName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.variantName || 'Loose'} • Limit:{' '}
                            {item.lowStockLimit} {item.unit}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-bold text-slate-800">
                            {item.currentStock} {item.unit}
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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

            {/* Expandable Secondary Analytics & Operations */}
            <div className="space-y-5">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowMore((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700"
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
