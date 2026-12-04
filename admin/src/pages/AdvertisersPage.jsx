import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, Eye } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SearchInput from '../components/SearchInput';
import FilterDropdown from '../components/FilterDropdown';
import DataTable from '../components/DataTable';
import FormModal from '../components/FormModal';
import useDebounce from '../hooks/useDebounce';
import adminAdsService from '../services/adminAdsService';
import { formatDate, formatNumber, formatPercent } from '../utils/formatters';

export const AdvertisersPage = () => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [status, setStatus] = useState('all');

  const [advertisers, setAdvertisers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAdvertiser, setSelectedAdvertiser] = useState(null);

  const fetchAdvertisers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminAdsService.listAdvertisers({
        search: debouncedSearch || undefined,
        status: status !== 'all' ? status : undefined,
      });
      if (res?.success) {
        setAdvertisers(res.data?.advertisers || []);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load advertisers');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status]);

  useEffect(() => {
    fetchAdvertisers();
  }, [fetchAdvertisers]);

  const columns = [
    {
      key: 'advertiserName',
      label: 'Advertiser',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <Briefcase className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">{row.advertiserName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {row.advertiserEmail || row.advertiserPhone || 'No direct contact stored'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'campaigns',
      label: 'Campaigns',
      render: (row) => (
        <span className="tabular-nums text-xs">
          <strong className="text-slate-900 dark:text-slate-100">{row.activeAds} active</strong> /{' '}
          {row.totalAds} total
        </span>
      ),
    },
    {
      key: 'impressions',
      label: 'Impressions',
      render: (row) => <span className="tabular-nums font-medium">{formatNumber(row.impressions)}</span>,
    },
    {
      key: 'clicks',
      label: 'Clicks',
      render: (row) => <span className="tabular-nums font-medium">{formatNumber(row.clicks)}</span>,
    },
    {
      key: 'ctr',
      label: 'CTR',
      render: (row) => (
        <span className="tabular-nums font-semibold text-orange-600">
          {formatPercent(row.ctr)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Details',
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedAdvertiser(row)}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-orange-400 hover:text-orange-600 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-200"
        >
          <Eye className="h-3.5 w-3.5" />
          Campaigns
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Advertisers"
        description="Consolidated directory of promotional partners derived directly from active and historical advertisements."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search advertiser name, email, or phone..."
          className="w-full sm:w-80"
        />
        <FilterDropdown
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All Advertisers' },
            { value: 'active', label: 'With Active Campaigns' },
            { value: 'inactive', label: 'No Active Campaigns' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        rows={advertisers}
        loading={loading}
        error={error}
        onRetry={fetchAdvertisers}
        emptyTitle="No advertisers registered"
        emptyDescription="Advertisers automatically appear here when advertisements are created."
      />

      <FormModal
        isOpen={Boolean(selectedAdvertiser)}
        onClose={() => setSelectedAdvertiser(null)}
        title={selectedAdvertiser?.advertiserName || 'Advertiser Campaigns'}
        subtitle={`${selectedAdvertiser?.totalAds || 0} total campaigns`}
      >
        {selectedAdvertiser && (
          <div className="divide-y divide-slate-100 dark:divide-[#252f42]">
            {selectedAdvertiser.ads.map((ad) => (
              <div key={ad._id} className="flex items-center justify-between gap-4 py-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{ad.title}</p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {formatDate(ad.startDate)} – {formatDate(ad.expiryDate)}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700 dark:bg-[#1c2434] dark:text-slate-300">
                    {ad.effectiveStatus}
                  </span>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {formatNumber(ad.impressionsCount)} imp · {formatNumber(ad.clicksCount)} clk (
                    {formatPercent(ad.ctr)})
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </FormModal>
    </div>
  );
};

export default AdvertisersPage;
