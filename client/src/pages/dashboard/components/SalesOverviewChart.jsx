import React, { useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../../utils/formatters';

const SalesOverviewChart = ({ salesAnalytics, dateRange }) => {
  const [trendMode, setTrendMode] = useState('daily');

  const rawDaily = Array.isArray(salesAnalytics?.dailyTrend)
    ? salesAnalytics.dailyTrend
    : [];
  const rawWeekly = Array.isArray(salesAnalytics?.weeklyTrend)
    ? salesAnalytics.weeklyTrend
    : [];
  const rawMonthly = Array.isArray(salesAnalytics?.monthlyTrend)
    ? salesAnalytics.monthlyTrend
    : [];
  const comparison = salesAnalytics?.periodComparison || {
    currentRevenue: 0,
    previousRevenue: 0,
  };

  const rawChartData =
    trendMode === 'weekly'
      ? rawWeekly
      : trendMode === 'monthly'
        ? rawMonthly
        : rawDaily;

  const chartData = rawChartData.map((point) => ({
    ...point,
    date: String(point?.date || ''),
    sales: Number.isFinite(Number(point?.sales)) ? Number(point.sales) : 0,
    previousSales: Number.isFinite(Number(point?.previousSales))
      ? Number(point.previousSales)
      : 0,
    bills: Number.isFinite(Number(point?.bills)) ? Number(point.bills) : 0,
  }));

  const hasCurrentTransactions = chartData.some(
    (point) => point.sales > 0 || point.bills > 0
  );

  const isTodayRange = dateRange?.range === 'today';
  const emptyMessage =
    trendMode === 'daily' && isTodayRange
      ? 'No sales transactions recorded today.'
      : 'No sales data recorded for this period.';

  const dailyTabLabel =
    salesAnalytics?.granularity === 'hourly' ? 'Hourly' : 'Daily';

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 dark:border-[#303030] dark:bg-[#1e1e1e]">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#f5f5f5]">
              Sales Overview
            </h2>
            <p className="tabular-nums text-xs text-slate-600 dark:text-[#b0b0b0]">
              Period total: {formatCurrency(comparison.currentRevenue)}
            </p>
          </div>
        </div>

        <div className="inline-flex w-fit rounded-md border border-slate-200 bg-slate-100 p-0.5 dark:border-[#303030] dark:bg-[#242424]">
          {[
            { id: 'daily', label: dailyTabLabel },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTrendMode(tab.id)}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                trendMode === tab.id
                  ? 'bg-white font-semibold text-orange-600 shadow-xs dark:bg-[#181818] dark:text-orange-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#b0b0b0] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-64 min-h-[256px] w-full min-w-0 sm:h-72">
        {hasCurrentTransactions ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
            <AreaChart
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="vyapixSalesOverviewGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F97316" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--vy-chart-grid)"
                strokeOpacity={0.5}
              />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: 'var(--vy-chart-axis)' }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={18}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: 'var(--vy-chart-axis)' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) =>
                  `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--vy-card-bg)',
                  color: 'var(--vy-text)',
                  borderRadius: '8px',
                  border: '1px solid var(--vy-border)',
                  fontSize: '12px',
                }}
                formatter={(value, name) => [
                  formatCurrency(value),
                  name === 'previousSales' ? 'Previous Period' : 'Sales',
                ]}
              />
              {trendMode === 'daily' && (
                <Area
                  type="monotone"
                  dataKey="previousSales"
                  stroke="#94A3B8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              <Area
                type="monotone"
                dataKey="sales"
                stroke="#EA580C"
                strokeWidth={2.5}
                fill="url(#vyapixSalesOverviewGrad)"
                dot={
                  chartData.length <= 2
                    ? { r: 4, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 1.5 }
                    : { r: 2, fill: '#EA580C', strokeWidth: 0 }
                }
                activeDot={{ r: 5, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center text-sm text-slate-500 dark:border-[#303030] dark:bg-[#242424]/50 dark:text-[#9ca3af]">
            {emptyMessage}
          </div>
        )}
      </div>
    </section>
  );
};

export default SalesOverviewChart;
