import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Eye,
  Megaphone,
  MousePointerClick,
  PauseCircle,
  SlidersHorizontal,
  Store,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import SkeletonLoader from '../components/SkeletonLoader';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import adminPlatformService from '../services/adminPlatformService';
import { formatDateTime, formatNumber, formatPercent } from '../utils/formatters';

export const OverviewPage = () => {
  const [data, setData] = useState(null);
  const [control, setControl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, ctrlRes] = await Promise.all([
        adminPlatformService.getOverview(),
        adminPlatformService.getGlobalAdControl(),
      ]);
      if (res?.success) {
        setData(res.data);
      }
      if (ctrlRes?.success) {
        setControl(ctrlRes.data?.control || null);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load overview metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const kpis = data?.kpis || {};
  const trend = data?.last7DaysTrend || [];
  const hasTrendActivity = trend.some((d) => d.impressions > 0 || d.clicks > 0);
  const recentActivity = data?.recentActivity || [];

  return (
    <div>
      <PageHeader
        title="Platform Overview"
        description="Real-time advertising inventory, engagement performance, and recent administrative activity."
        actions={
          <Link
            to="/advertisements"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700"
          >
            <Megaphone className="h-3.5 w-3.5" />
            Manage Advertisements
          </Link>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <SkeletonLoader variant="stats" cards={6} />
          <SkeletonLoader variant="card" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchOverview} />
      ) : (
        <div className="space-y-6">
          {control && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
                    control.adsEnabledGlobally
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
                  }`}
                >
                  Master Ads: {control.adsEnabledGlobally ? 'ON' : 'OFF'}
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Custom Ads: <strong>{control.customAdsEnabled ? 'ON' : 'OFF'}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Google AdSense: <strong>{control.googleAdSenseEnabled ? 'ON' : 'OFF'}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Public Web: <strong>{control.publicWebsiteAdsEnabled ? 'ON' : 'OFF'}</strong>
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to="/ad-control"
                  className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Control Center
                </Link>
                <Link
                  to="/shop-ads"
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-orange-600 dark:text-slate-300"
                >
                  <Store className="h-3.5 w-3.5" />
                  Shop Controls
                </Link>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              title="Total Ads"
              value={formatNumber(kpis.totalAds)}
              subtitle="All stored campaigns"
              icon={Megaphone}
              accent="slate"
            />
            <StatCard
              title="Active Ads"
              value={formatNumber(kpis.activeAds)}
              subtitle="Live & eligible now"
              icon={CheckCircle2}
              accent="emerald"
            />
            <StatCard
              title="Inactive Ads"
              value={formatNumber(kpis.inactiveAds)}
              subtitle={`${kpis.disabledAds || 0} disabled · ${kpis.expiredAds || 0} expired`}
              icon={PauseCircle}
              accent="amber"
            />
            <StatCard
              title="Total Impressions"
              value={formatNumber(kpis.totalImpressions)}
              subtitle={`Banner: ${formatNumber(kpis.bannerImpressions)} · Full-Screen: ${formatNumber(kpis.fullscreenImpressions)}`}
              icon={Eye}
              accent="sky"
            />
            <StatCard
              title="Total Clicks"
              value={formatNumber(kpis.totalClicks)}
              subtitle={`Banner: ${formatNumber(kpis.bannerClicks)} · Full-Screen: ${formatNumber(kpis.fullscreenClicks)}`}
              icon={MousePointerClick}
              accent="orange"
            />
            <StatCard
              title="Overall CTR"
              value={formatPercent(kpis.overallCtr)}
              subtitle="Clicks / Impressions"
              icon={TrendingUp}
              accent="emerald"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    7-Day Engagement Trend
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Daily impressions and clicks recorded across public Vyapix placements
                  </p>
                </div>
                <Link
                  to="/analytics"
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  Detailed Analytics →
                </Link>
              </div>

              <div className="h-64 w-full min-w-0">
                {hasTrendActivity ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                    <AreaChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="adminImpGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ea580c" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#ea580c" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--admin-chart-grid)" strokeOpacity={0.5} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="impressions"
                        name="Impressions"
                        stroke="#ea580c"
                        strokeWidth={2}
                        fill="url(#adminImpGrad)"
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="clicks"
                        name="Clicks"
                        stroke="#0284c7"
                        strokeWidth={2}
                        fill="none"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    icon={TrendingUp}
                    title="No impression activity yet"
                    description="Engagement metrics will populate automatically as active advertisements render on the public site."
                  />
                )}
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-orange-600" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Recent Activity
                  </h2>
                </div>
                <Link
                  to="/activity-logs"
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  All Logs →
                </Link>
              </div>

              {recentActivity.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-[#252f42]">
                  {recentActivity.map((log) => (
                    <div key={log._id} className="py-2.5 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {log.description}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="font-mono">{log.action}</span>
                        <span>{formatDateTime(log.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-slate-400">
                  No administrative audit logs recorded yet.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

export default OverviewPage;
