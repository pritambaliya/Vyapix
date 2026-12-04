import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Eye, MousePointerClick, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import DateRangePicker from '../components/DateRangePicker';
import FilterDropdown from '../components/FilterDropdown';
import DataTable from '../components/DataTable';
import SkeletonLoader from '../components/SkeletonLoader';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import adminPlatformService from '../services/adminPlatformService';
import adminAdsService from '../services/adminAdsService';
import {
  AD_PLACEMENTS,
  AD_TYPES,
  formatNumber,
  formatPercent,
  getPlacementLabel,
  toIstDateInput,
} from '../utils/formatters';

export const AnalyticsPage = () => {
  const defaultEnd = toIstDateInput(new Date());
  const defaultStart = toIstDateInput(new Date(Date.now() - 13 * 86400000));

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [placement, setPlacement] = useState('');
  const [adType, setAdType] = useState('');
  const [adId, setAdId] = useState('');

  const [adOptions, setAdOptions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminAdsService
      .list({ page: 1, limit: 100 })
      .then((res) => {
        if (res?.success) {
          setAdOptions(res.data?.advertisements || []);
        }
      })
      .catch(() => {});
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminPlatformService.getAnalytics({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        placement: placement || undefined,
        adType: adType || undefined,
        adId: adId || undefined,
      });
      if (res?.success) {
        setAnalytics(res.data);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load analytics');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, placement, adType, adId]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const summary = analytics?.summary || { totalImpressions: 0, totalClicks: 0, overallCtr: 0 };
  const series = analytics?.dailySeries || [];
  const adRows = analytics?.adPerformance || [];
  const hasImpressions = series.some((d) => d.impressions > 0);
  const hasClicks = series.some((d) => d.clicks > 0);
  const hasCtr = series.some((d) => d.ctr > 0);

  const columns = [
    {
      key: 'title',
      label: 'Advertisement',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-slate-100">{row.title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{row.advertiserName}</p>
        </div>
      ),
    },
    {
      key: 'adType',
      label: 'Format',
      render: (row) => (
        <span
          className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
            row.adType === 'fullscreen'
              ? 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300'
              : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
          }`}
        >
          {row.adType === 'fullscreen' ? 'Full-Screen' : 'Banner'}
        </span>
      ),
    },
    {
      key: 'placements',
      label: 'Placements',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.placements || []).map((p) => (
            <span
              key={p}
              className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-[#1c2434] dark:text-slate-300"
            >
              {getPlacementLabel(p)}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700 dark:bg-[#1c2434] dark:text-slate-300">
          {row.effectiveStatus}
        </span>
      ),
    },
    {
      key: 'periodImpressions',
      label: 'Period Impressions',
      render: (row) => <span className="font-semibold tabular-nums">{formatNumber(row.periodImpressions)}</span>,
    },
    {
      key: 'periodClicks',
      label: 'Period Clicks',
      render: (row) => <span className="font-semibold tabular-nums">{formatNumber(row.periodClicks)}</span>,
    },
    {
      key: 'periodCloses',
      label: 'Closes',
      render: (row) => <span className="tabular-nums text-slate-600 dark:text-slate-300">{formatNumber(row.periodCloses)}</span>,
    },
    {
      key: 'periodRedisplays',
      label: 'Redisplays',
      render: (row) => <span className="tabular-nums text-slate-600 dark:text-slate-300">{formatNumber(row.periodRedisplays)}</span>,
    },
    {
      key: 'periodCtr',
      label: 'Period CTR',
      render: (row) => <span className="font-semibold text-orange-600 tabular-nums">{formatPercent(row.periodCtr)}</span>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Advertising Analytics"
        description="Track real date-wise impressions, clicks, click-through rate, and campaign breakdown."
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <DateRangePicker
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onReset={() => {
            setStartDate(defaultStart);
            setEndDate(defaultEnd);
          }}
        />

        <FilterDropdown
          label="Format"
          value={adType}
          onChange={setAdType}
          options={[{ value: '', label: 'All Formats' }, ...AD_TYPES]}
        />

        <FilterDropdown
          label="Placement"
          value={placement}
          onChange={setPlacement}
          options={[{ value: '', label: 'All Placements' }, ...AD_PLACEMENTS]}
        />

        <FilterDropdown
          label="Campaign"
          value={adId}
          onChange={setAdId}
          options={[
            { value: '', label: 'All Campaigns' },
            ...adOptions.map((a) => ({ value: a._id, label: a.title })),
          ]}
        />
      </div>

      {loading ? (
        <div className="space-y-6">
          <SkeletonLoader variant="stats" cards={3} />
          <SkeletonLoader variant="card" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAnalytics} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Period Impressions"
              value={formatNumber(summary.totalImpressions)}
              subtitle={`Banner: ${formatNumber(summary.bannerImpressions)} · Full-Screen: ${formatNumber(summary.fullscreenImpressions)}`}
              icon={Eye}
              accent="sky"
            />
            <StatCard
              title="Period Clicks"
              value={formatNumber(summary.totalClicks)}
              subtitle={`Banner: ${formatNumber(summary.bannerClicks)} · Full-Screen: ${formatNumber(summary.fullscreenClicks)}`}
              icon={MousePointerClick}
              accent="orange"
            />
            <StatCard
              title="Period CTR"
              value={formatPercent(summary.overallCtr)}
              subtitle={`Banner: ${formatPercent(summary.bannerCtr)} · Full-Screen: ${formatPercent(summary.fullscreenCtr)}`}
              icon={TrendingUp}
              accent="emerald"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-[#252f42] dark:bg-[#131926]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Banner Format Performance
              </p>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3 text-xs">
                <span className="text-slate-600 dark:text-slate-300">
                  Impressions: <strong className="text-slate-900 dark:text-white">{formatNumber(summary.bannerImpressions)}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Clicks: <strong className="text-slate-900 dark:text-white">{formatNumber(summary.bannerClicks)}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  CTR: <strong className="text-orange-600">{formatPercent(summary.bannerCtr)}</strong>
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-[#252f42] dark:bg-[#131926]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Full-Screen Interstitial Performance
              </p>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3 text-xs">
                <span className="text-slate-600 dark:text-slate-300">
                  Impressions: <strong className="text-slate-900 dark:text-white">{formatNumber(summary.fullscreenImpressions)}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Clicks: <strong className="text-slate-900 dark:text-white">{formatNumber(summary.fullscreenClicks)}</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  CTR: <strong className="text-orange-600">{formatPercent(summary.fullscreenCtr)}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <h2 className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daily Impressions
              </h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                Verified public banner renders per day
              </p>
              <div className="h-60 w-full min-w-0">
                {hasImpressions ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                    <AreaChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--admin-chart-grid)" strokeOpacity={0.5} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="bannerImpressions"
                        name="Banner Impressions"
                        stroke="#0284c7"
                        fill="#0284c7"
                        fillOpacity={0.14}
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="fullscreenImpressions"
                        name="Full-Screen Impressions"
                        stroke="#9333ea"
                        fill="#9333ea"
                        fillOpacity={0.12}
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    icon={Eye}
                    title="No impressions recorded"
                    description="No ad impressions were logged for the selected range and filters."
                  />
                )}
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <h2 className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daily Clicks
              </h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                Verified banner outbound click-throughs per day
              </p>
              <div className="h-60 w-full min-w-0">
                {hasClicks ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                    <BarChart data={series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--admin-chart-grid)" strokeOpacity={0.5} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar
                        dataKey="bannerClicks"
                        name="Banner Clicks"
                        fill="#ea580c"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="fullscreenClicks"
                        name="Full-Screen Clicks"
                        fill="#9333ea"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    icon={MousePointerClick}
                    title="No clicks recorded"
                    description="No ad clicks were recorded during this period."
                  />
                )}
              </div>
            </section>
          </div>

          <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
            <h2 className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Click-Through Rate (CTR %) Trend
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Daily ratio of clicks to impressions (%)
            </p>
            <div className="h-60 w-full min-w-0">
              {hasCtr ? (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <LineChart data={series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--admin-chart-grid)" strokeOpacity={0.5} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                    <YAxis unit="%" tick={{ fontSize: 11, fill: 'var(--admin-chart-axis)' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(val) => [`${val}%`, 'CTR']} />
                    <Line
                      type="monotone"
                      dataKey="ctr"
                      name="CTR"
                      stroke="#059669"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title="No CTR trend available"
                  description="CTR charts render once clicks and impressions accumulate in this date range."
                />
              )}
            </div>
          </section>

          <div>
            <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              Advertisement-wise Performance
            </h2>
            <DataTable
              columns={columns}
              rows={adRows}
              emptyTitle="No campaigns match filters"
              emptyDescription="Adjust filters or create advertisements to inspect individual campaign stats."
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsPage;
