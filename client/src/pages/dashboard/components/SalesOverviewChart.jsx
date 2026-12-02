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
    <section className="rounded-2xl border border-orange-100 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Sales Overview
            </h2>
            <p className="text-xs text-slate-500">
              Period total: {formatCurrency(comparison.currentRevenue)}
            </p>
          </div>
        </div>

        <div className="inline-flex w-fit rounded-xl border border-orange-100 bg-orange-50/50 p-1">
          {[
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTrendMode(tab.id)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                trendMode === tab.id
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-slate-600 hover:text-orange-700'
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
