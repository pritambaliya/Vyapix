import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  PauseCircle,
  Power,
  ShieldOff,
  Store,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import SearchInput from '../components/SearchInput';
import FilterDropdown from '../components/FilterDropdown';
import DataTable from '../components/DataTable';
import FormModal from '../components/FormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import adminPlatformService from '../services/adminPlatformService';
import { formatDateTime, formatNumber } from '../utils/formatters';

export const ShopAdsPage = () => {
  const { success, error } = useToast();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [adStatus, setAdStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [shops, setShops] = useState([]);
  const [summary, setSummary] = useState({ totalShops: 0, enabledShops: 0, disabledShops: 0 });
  const [globalAdsEnabled, setGlobalAdsEnabled] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedShopIds, setSelectedShopIds] = useState([]);
  const [updatingShopId, setUpdatingShopId] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const [inspectShop, setInspectShop] = useState(null);

  const fetchShops = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminPlatformService.listShops({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        adStatus,
      });
      if (res?.success) {
        setShops(res.data?.shops || []);
        setSummary(res.data?.summary || { totalShops: 0, enabledShops: 0, disabledShops: 0 });
        setGlobalAdsEnabled(res.data?.globalAdsEnabled !== false);
        setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
        setSelectedShopIds([]);
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load shop advertisement settings');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, adStatus]);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, adStatus]);

  const handleToggleShop = async (shop) => {
    if (updatingShopId) return;
    setUpdatingShopId(shop.shopId);
    try {
      const res = await adminPlatformService.updateShopAdStatus(shop.shopId, !shop.adsEnabled);
      success(res?.message || 'Shop advertisement status updated');
      fetchShops();
    } catch (err) {
      error(err?.message || 'Unable to update shop advertisement status');
    } finally {
      setUpdatingShopId('');
    }
  };

  const handleInspectShop = async (shopId) => {
    try {
      const res = await adminPlatformService.getShopAdDetails(shopId);
      if (res?.success && res.data?.shop) {
        setInspectShop(res.data.shop);
      }
    } catch (err) {
      error(err?.message || 'Unable to fetch shop details');
    }
  };

  const handleBulkConfirm = async () => {
    if (!bulkConfirm || bulkLoading) return;
    setBulkLoading(true);
    try {
      const res = await adminPlatformService.bulkUpdateShopAdStatus({
        scope: bulkConfirm.scope,
        shopIds: bulkConfirm.shopIds,
        adsEnabled: bulkConfirm.adsEnabled,
      });
      success(res?.message || 'Bulk shop advertisement update applied');
      setBulkConfirm(null);
      setSelectedShopIds([]);
      fetchShops();
    } catch (err) {
      error(err?.message || 'Failed to run bulk update');
    } finally {
      setBulkLoading(false);
    }
  };

  const allOnPageSelected =
    shops.length > 0 && shops.every((s) => selectedShopIds.includes(s.shopId));

  const toggleSelectAllPage = () => {
    if (allOnPageSelected) {
      setSelectedShopIds([]);
    } else {
      setSelectedShopIds(shops.map((s) => s.shopId));
    }
  };

  const toggleSelectOne = (shopId) => {
    setSelectedShopIds((prev) =>
      prev.includes(shopId) ? prev.filter((id) => id !== shopId) : [...prev, shopId]
    );
  };

  const columns = [
    {
      key: 'select',
      label: (
        <input
          type="checkbox"
          aria-label="Select all shops on page"
          checked={allOnPageSelected}
          onChange={toggleSelectAllPage}
          className="h-3.5 w-3.5 accent-orange-600"
        />
      ),
      render: (s) => (
        <input
          type="checkbox"
          aria-label={`Select ${s.shopName}`}
          checked={selectedShopIds.includes(s.shopId)}
          onChange={() => toggleSelectOne(s.shopId)}
          className="h-3.5 w-3.5 accent-orange-600"
        />
      ),
    },
    {
      key: 'shopName',
      label: 'Shop',
      render: (s) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{s.shopName}</p>
          <p className="truncate text-[11px] text-slate-400">{s.address || '—'}</p>
        </div>
      ),
    },
    {
      key: 'shopId',
      label: 'Shop ID',
      render: (s) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">{s.shopId}</span>
      ),
    },
    {
      key: 'owner',
      label: 'Owner',
      render: (s) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800 dark:text-slate-200">{s.owner?.name || '—'}</p>
          <p className="text-slate-400">{s.owner?.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'adsEnabled',
      label: 'Ad Status',
      render: (s) => (
        <div className="flex flex-col items-start gap-1">
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              s.adsEnabled
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
            }`}
          >
            {s.adsEnabled ? 'Enabled' : 'Stopped'}
          </span>
          {!globalAdsEnabled && s.adsEnabled && (
            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
              Paused by Global OFF
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'adsUpdatedAt',
      label: 'Last Modified',
      render: (s) => (
        <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {formatDateTime(s.adsUpdatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (s) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleInspectShop(s.shopId)}
            aria-label={`View ad config for ${s.shopName}`}
            title="View shop advertisement configuration"
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={updatingShopId === s.shopId}
            onClick={() => handleToggleShop(s)}
            aria-label={s.adsEnabled ? `Stop ads for ${s.shopName}` : `Enable ads for ${s.shopName}`}
            className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
              s.adsEnabled
                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {s.adsEnabled ? 'Stop Ads' : 'Enable Ads'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Shop Advertisement Control"
        description="Enable or pause advertisements per individual Vyapix shop without affecting store accounts, billing, or inventory."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setBulkConfirm({
                  scope: 'all',
                  adsEnabled: false,
                  title: 'Stop Advertisements for All Shops',
                  message:
                    'This updates every shop in the database to adsEnabled = false. Store accounts, POS billing, and inventory remain completely unaffected.',
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <ShieldOff className="h-3.5 w-3.5" />
              Stop All Shops
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkConfirm({
                  scope: 'all',
                  adsEnabled: true,
                  title: 'Enable Advertisements for All Shops',
                  message:
                    'All shops will be set to adsEnabled = true. Global Master Switch still governs overall delivery.',
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Enable All Shops
            </button>
          </div>
        }
      />

      {!globalAdsEnabled && (
        <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Global Master Advertisement Switch is currently OFF and overrides all individual shop settings without modifying them.
          </span>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Registered Shops"
          value={formatNumber(summary.totalShops)}
          subtitle="Total merchant workspaces"
          icon={Store}
          accent="slate"
        />
        <StatCard
          title="Ads Enabled Shops"
          value={formatNumber(summary.enabledShops)}
          subtitle="Individually allowed to display ads"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Ads Stopped Shops"
          value={formatNumber(summary.disabledShops)}
          subtitle="Explicitly paused per shop"
          icon={PauseCircle}
          accent="amber"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by shop name, Shop ID, or owner email..."
            className="w-full sm:w-80"
          />
          <FilterDropdown
            label="Shop Ad Status"
            value={adStatus}
            onChange={setAdStatus}
            options={[
              { value: 'all', label: 'All Shops' },
              { value: 'enabled', label: 'Ads Enabled' },
              { value: 'disabled', label: 'Ads Stopped' },
            ]}
          />
        </div>

        {selectedShopIds.length > 0 && (
          <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-2xs dark:border-[#334155] dark:bg-[#131926]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {selectedShopIds.length} selected
            </span>
            <button
              type="button"
              onClick={() =>
                setBulkConfirm({
                  scope: 'selected',
                  shopIds: selectedShopIds,
                  adsEnabled: false,
                  title: `Stop Ads for ${selectedShopIds.length} Selected Shop(s)`,
                  message: 'Advertisements will stop for the selected shops immediately.',
                })
              }
              className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
            >
              Stop Selected
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkConfirm({
                  scope: 'selected',
                  shopIds: selectedShopIds,
                  adsEnabled: true,
                  title: `Enable Ads for ${selectedShopIds.length} Selected Shop(s)`,
                  message: 'Advertisements will be enabled for the selected shops.',
                })
              }
              className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
            >
              Enable Selected
            </button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={shops}
        loading={loading}
        error={loadError}
        onRetry={fetchShops}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No matching shops found"
        emptyDescription="Try searching by another shop name, exact MongoDB Shop ID, or owner email."
      />

      <FormModal
        isOpen={Boolean(inspectShop)}
        onClose={() => setInspectShop(null)}
        title="Shop Advertisement Configuration"
        subtitle={inspectShop ? inspectShop.shopName : ''}
        maxWidth="max-w-lg"
      >
        {inspectShop && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="text-slate-500">Immutable Shop ID</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {inspectShop.shopId}
              </span>
            </div>
            <div className="flex justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="text-slate-500">Owner</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {inspectShop.owner?.name} ({inspectShop.owner?.email})
              </span>
            </div>
            <div className="flex justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="text-slate-500">Shop Switch</span>
              <span
                className={`font-semibold ${
                  inspectShop.adsEnabled ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {inspectShop.adsEnabled ? 'Enabled' : 'Stopped'}
              </span>
            </div>
            <div className="flex justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="text-slate-500">Effective Delivery Status</span>
              <span
                className={`font-semibold ${
                  inspectShop.effectiveAdsAllowed ? 'text-emerald-600' : 'text-amber-600'
                }`}
              >
                {inspectShop.effectiveAdsAllowed
                  ? 'Allowed to Serve Eligible Ads'
                  : 'Blocked (Global OFF or Shop Stopped)'}
              </span>
            </div>
            <div className="flex justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="text-slate-500">Last Modified</span>
              <span className="tabular-nums text-slate-700 dark:text-slate-300">
                {formatDateTime(inspectShop.adsUpdatedAt)}
              </span>
            </div>
          </div>
        )}
      </FormModal>

      <ConfirmationModal
        isOpen={Boolean(bulkConfirm)}
        onClose={() => setBulkConfirm(null)}
        onConfirm={handleBulkConfirm}
        title={bulkConfirm?.title || 'Confirm Bulk Update'}
        message={bulkConfirm?.message || ''}
        confirmText={bulkConfirm?.adsEnabled ? 'Enable' : 'Stop'}
        variant={bulkConfirm?.adsEnabled ? 'primary' : 'danger'}
        loading={bulkLoading}
      />
    </div>
  );
};

export default ShopAdsPage;
