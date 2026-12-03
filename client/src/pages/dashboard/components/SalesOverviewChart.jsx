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

const SalesOverviewChart = ({ salesAnalytics }) => {
  const [trendMode, setTrendMode] = useState('daily');

  const dailyTrend = salesAnalytics?.dailyTrend || [];
  const weeklyTrend = salesAnalytics?.weeklyTrend || [];
  const monthlyTrend = salesAnalytics?.monthlyTrend || [];
  const comparison = salesAnalytics?.periodComparison || {
    currentRevenue: 0,
    previousRevenue: 0,
  };

  const chartData =
    trendMode === 'weekly'
      ? weeklyTrend
      : trendMode === 'monthly'
        ? monthlyTrend
        : dailyTrend;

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
            { id: 'daily', label: 'Daily' },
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

      <div className="h-64 w-full sm:h-72">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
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
              />
              <YAxis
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
                  borderRadius: '10px',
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
                />
              )}
              <Area
                type="monotone"
                dataKey="sales"
                stroke="#EA580C"
                strokeWidth={2.5}
                fill="url(#vyapixSalesOverviewGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            No sales data recorded for this period.
          </div>
        )}
      </div>
    </section>
  );
};

export default SalesOverviewChart;
