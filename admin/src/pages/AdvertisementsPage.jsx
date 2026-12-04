import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ExternalLink,
  Eye,
  Monitor,
  Pencil,
  Plus,
  Power,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SearchInput from '../components/SearchInput';
import FilterDropdown from '../components/FilterDropdown';
import DataTable from '../components/DataTable';
import FormModal from '../components/FormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import AdPreviewFrame from '../components/AdPreviewFrame';
import useDebounce from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import adminAdsService from '../services/adminAdsService';
import adminPlatformService from '../services/adminPlatformService';
import {
  AD_PLACEMENTS,
  AD_TYPES,
  BANNER_PLACEMENTS,
  formatDate,
  formatNumber,
  formatPercent,
  getPlacementLabel,
  toIstDateInput,
} from '../utils/formatters';

const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
  scheduled: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
  expired: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
  disabled: 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300',
};

const EMPTY_FORM = {
  title: '',
  description: '',
  ctaText: 'Learn More',
  adType: 'banner',
  advertiserName: '',
  advertiserEmail: '',
  advertiserPhone: '',
  redirectUrl: '',
  placements: ['bottom_sticky'],
  shopTargetingMode: 'all',
  targetShopIds: [],
  allowDismiss: true,
  closeDelaySeconds: 5,
  fullscreenCooldownMinutes: 60,
  startDate: '',
  expiryDate: '',
  isActive: true,
};

export const AdvertisementsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, error } = useToast();

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('all');
  const [adTypeFilter, setAdTypeFilter] = useState('');
  const [placementFilter, setPlacementFilter] = useState('');
  const [page, setPage] = useState(1);

  const [ads, setAds] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [previewAd, setPreviewAd] = useState(null);
  const [previewViewport, setPreviewViewport] = useState('desktop');
  const [formPreviewOpen, setFormPreviewOpen] = useState(false);
  const [shopsList, setShopsList] = useState([]);
  const [shopSearch, setShopSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadShopsForTargeting = useCallback(async () => {
    try {
      const res = await adminPlatformService.listShops({ page: 1, limit: 100 });
      if (res?.success) {
        setShopsList(res.data?.shops || []);
      }
    } catch {
    }
  }, []);

  useEffect(() => {
    loadShopsForTargeting();
  }, [loadShopsForTargeting]);

  const fetchAds = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminAdsService.list({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        adType: adTypeFilter || undefined,
        placement: placementFilter || undefined,
      });
      if (res?.success) {
        setAds(res.data?.advertisements || []);
        setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load advertisements');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, adTypeFilter, placementFilter]);

  useEffect(() => {
    fetchAds();
  }, [fetchAds]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, adTypeFilter, placementFilter]);

  useEffect(() => {
    const paramSearch = searchParams.get('search') || '';
    if (paramSearch && paramSearch !== search) {
      setSearch(paramSearch);
    }
  }, [searchParams]);

  const openCreateModal = () => {
    const todayStr = toIstDateInput(new Date());
    const nextMonth = new Date(Date.now() + 30 * 86400000);
    setEditingAd(null);
    setForm({
      ...EMPTY_FORM,
      startDate: todayStr,
      expiryDate: toIstDateInput(nextMonth),
    });
    setBannerFile(null);
    setBannerPreview('');
    setFormPreviewOpen(false);
    setShopSearch('');
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (ad) => {
    const resolvedType = ad.adType === 'fullscreen' ? 'fullscreen' : 'banner';
    const defaultPlacements =
      resolvedType === 'fullscreen' ? ['fullscreen_interstitial'] : ['bottom_sticky'];
    setEditingAd(ad);
    setForm({
      title: ad.title || '',
      description: ad.description || '',
      ctaText: ad.ctaText || 'Learn More',
      adType: resolvedType,
      advertiserName: ad.advertiserName || '',
      advertiserEmail: ad.advertiserEmail || '',
      advertiserPhone: ad.advertiserPhone || '',
      redirectUrl: ad.redirectUrl || '',
      placements:
        Array.isArray(ad.placements) && ad.placements.length ? ad.placements : defaultPlacements,
      shopTargetingMode: ad.shopTargetingMode || 'all',
      targetShopIds: Array.isArray(ad.targetShopIds) ? ad.targetShopIds.map((id) => String(id)) : [],
      allowDismiss: ad.allowDismiss !== false,
      closeDelaySeconds:
        typeof ad.closeDelaySeconds === 'number' ? ad.closeDelaySeconds : 5,
      fullscreenCooldownMinutes:
        typeof ad.fullscreenCooldownMinutes === 'number' ? ad.fullscreenCooldownMinutes : 60,
      startDate: toIstDateInput(ad.startDate),
      expiryDate: toIstDateInput(ad.expiryDate),
      isActive: Boolean(ad.isActive),
    });
    setBannerFile(null);
    setBannerPreview(ad.banner?.url || '');
    setFormPreviewOpen(false);
    setShopSearch('');
    setFormErrors({});
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormErrors((prev) => ({ ...prev, banner: 'Banner image must be under 5MB' }));
      return;
    }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
    setFormErrors((prev) => ({ ...prev, banner: '' }));
  };

  const handlePlacementToggle = (placementKey) => {
    setForm((prev) => {
      const exists = prev.placements.includes(placementKey);
      const next = exists
        ? prev.placements.filter((p) => p !== placementKey)
        : [...prev.placements, placementKey];
      return { ...prev, placements: next };
    });
    setFormErrors((prev) => ({ ...prev, placements: '' }));
  };

  const handleAdTypeChange = (nextType) => {
    setForm((prev) => {
      const sanitizedPlacements =
        nextType === 'fullscreen'
          ? ['fullscreen_interstitial']
          : prev.placements.filter((p) => p !== 'fullscreen_interstitial');
      return {
        ...prev,
        adType: nextType,
        placements:
          nextType === 'fullscreen'
            ? sanitizedPlacements
            : sanitizedPlacements.length
              ? sanitizedPlacements
              : ['bottom_sticky'],
      };
    });
    setFormErrors((prev) => ({ ...prev, placements: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const errs = {};
    if (!form.title.trim()) errs.title = 'Title is required';
    if (!form.advertiserName.trim()) errs.advertiserName = 'Advertiser name is required';
    if (!/^https?:\/\/.+/i.test(form.redirectUrl.trim())) {
      errs.redirectUrl = 'Enter a valid http:// or https:// redirect URL';
    }
    if (!form.placements.length) errs.placements = 'Select at least one placement';
    if (!form.startDate) errs.startDate = 'Start date is required';
    if (!form.expiryDate) errs.expiryDate = 'Expiry date is required';
    if (form.startDate && form.expiryDate && form.expiryDate < form.startDate) {
      errs.expiryDate = 'Expiry date must be on or after start date';
    }
    const closeDelay = Number(form.closeDelaySeconds);
    if (!Number.isFinite(closeDelay) || closeDelay < 0 || closeDelay > 30) {
      errs.closeDelaySeconds = 'Close delay must be between 0 and 30 seconds';
    }
    const cooldownMins = Number(form.fullscreenCooldownMinutes);
    if (
      form.adType === 'fullscreen' &&
      (!Number.isFinite(cooldownMins) || cooldownMins < 1 || cooldownMins > 1440)
    ) {
      errs.fullscreenCooldownMinutes = 'Frequency cap must be between 1 and 1440 minutes';
    }
    if (!editingAd && !bannerFile) {
      errs.banner = 'Please upload a banner image';
    }
    if (form.shopTargetingMode === 'selected' && form.targetShopIds.length === 0) {
      errs.targetShopIds = 'Select at least one shop or switch to All Eligible Shops';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('ctaText', form.ctaText.trim() || 'Learn More');
      fd.append('adType', form.adType);
      fd.append('advertiserName', form.advertiserName.trim());
      fd.append('advertiserEmail', form.advertiserEmail.trim());
      fd.append('advertiserPhone', form.advertiserPhone.trim());
      fd.append('redirectUrl', form.redirectUrl.trim());
      fd.append(
        'placements',
        JSON.stringify(form.adType === 'fullscreen' ? ['fullscreen_interstitial'] : form.placements)
      );
      fd.append('shopTargetingMode', form.shopTargetingMode);
      fd.append('targetShopIds', JSON.stringify(form.targetShopIds));
      fd.append('allowDismiss', String(form.allowDismiss));
      fd.append('closeDelaySeconds', String(Math.round(closeDelay)));
      fd.append(
        'fullscreenCooldownMinutes',
        String(Math.round(Number.isFinite(cooldownMins) ? cooldownMins : 60))
      );
      fd.append('startDate', form.startDate);
      fd.append('expiryDate', form.expiryDate);
      fd.append('isActive', String(form.isActive));
      if (bannerFile) {
        fd.append('banner', bannerFile);
      }

      if (editingAd) {
        await adminAdsService.update(editingAd._id, fd);
        success('Advertisement updated successfully');
      } else {
        await adminAdsService.create(fd);
        success('Advertisement created successfully');
      }

      setModalOpen(false);
      fetchAds();
    } catch (err) {
      if (err?.data?.errors) {
        setFormErrors(err.data.errors);
      }
      error(err?.message || 'Failed to save advertisement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (ad) => {
    try {
      const res = await adminAdsService.toggleStatus(ad._id, !ad.isActive);
      success(res?.message || 'Advertisement status updated');
      fetchAds();
    } catch (err) {
      error(err?.message || 'Unable to change status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminAdsService.remove(deleteTarget._id);
      success('Advertisement deleted');
      setDeleteTarget(null);
      fetchAds();
    } catch (err) {
      error(err?.message || 'Failed to delete advertisement');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'banner',
      label: 'Campaign',
      render: (ad) => (
        <div className="flex items-center gap-3">
          <img
            src={ad.banner?.url}
            alt={ad.title}
            className="h-11 w-18 shrink-0 rounded border border-slate-200 bg-slate-100 object-cover dark:border-[#334155] dark:bg-[#1c2434]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{ad.title}</p>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  ad.adType === 'fullscreen'
                    ? 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300'
                    : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                }`}
              >
                {ad.adType === 'fullscreen' ? 'Full-Screen' : 'Banner'}
              </span>
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {ad.advertiserName}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'placements',
      label: 'Placements',
      render: (ad) => (
        <div className="flex flex-wrap gap-1">
          {(ad.placements || []).map((p) => (
            <span
              key={p}
              className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-[#1c2434] dark:text-slate-300"
            >
              {getPlacementLabel(p)}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'schedule',
      label: 'Schedule',
      render: (ad) => (
        <div className="text-xs tabular-nums">
          <p className="font-medium text-slate-700 dark:text-slate-200">{formatDate(ad.startDate)}</p>
          <p className="text-slate-400">to {formatDate(ad.expiryDate)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (ad) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            STATUS_STYLES[ad.effectiveStatus] || STATUS_STYLES.disabled
          }`}
        >
          {ad.effectiveStatus}
        </span>
      ),
    },
    {
      key: 'metrics',
      label: 'Performance',
      render: (ad) => (
        <div className="text-xs tabular-nums">
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            {formatNumber(ad.impressionsCount)} imp · {formatNumber(ad.clicksCount)} clk
          </p>
          <p className="text-slate-500 dark:text-slate-400">CTR {formatPercent(ad.ctr)}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (ad) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreviewAd(ad)}
            title="Preview advertisement"
            aria-label={`Preview ${ad.title}`}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(ad)}
            title="Edit advertisement"
            aria-label={`Edit ${ad.title}`}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-orange-600 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleStatus(ad)}
            title={ad.isActive ? 'Deactivate' : 'Activate'}
            aria-label={ad.isActive ? `Deactivate ${ad.title}` : `Activate ${ad.title}`}
            className={`rounded p-1.5 transition-colors ${
              ad.isActive
                ? 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15'
                : 'text-slate-400 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800'
            }`}
          >
            <Power className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(ad)}
            title="Delete advertisement"
            aria-label={`Delete ${ad.title}`}
            className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Advertisements"
        description="Create, schedule, preview, and manage promotional campaigns displayed across Vyapix public pages."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Create Advertisement
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            if (!val && searchParams.has('search')) setSearchParams({}, { replace: true });
          }}
          placeholder="Search by title or advertiser..."
          className="w-full sm:w-72"
        />

        <FilterDropdown
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'active', label: 'Active Now' },
            { value: 'scheduled', label: 'Scheduled' },
            { value: 'expired', label: 'Expired' },
            { value: 'disabled', label: 'Disabled' },
          ]}
        />

        <FilterDropdown
          label="Format"
          value={adTypeFilter}
          onChange={setAdTypeFilter}
          options={[{ value: '', label: 'All Formats' }, ...AD_TYPES]}
        />

        <FilterDropdown
          label="Placement"
          value={placementFilter}
          onChange={setPlacementFilter}
          options={[
            { value: '', label: 'All Placements' },
            ...AD_PLACEMENTS,
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        rows={ads}
        loading={loading}
        error={loadError}
        onRetry={fetchAds}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No advertisements found"
        emptyDescription="Create your first banner advertisement to display promotions on Vyapix public pages."
        emptyAction={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Create Advertisement
          </button>
        }
      />

      <FormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAd ? 'Edit Advertisement' : 'Create Advertisement'}
        subtitle="Only active ads within their configured date range are shown publicly."
        loading={submitting}
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-md border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="ad-crud-form"
              disabled={submitting}
              className="inline-flex h-9 items-center justify-center rounded-md bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingAd ? 'Update Advertisement' : 'Publish Advertisement'}
            </button>
          </>
        }
      >
        <form id="ad-crud-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <span className="mb-1.5 block font-medium text-slate-700 dark:text-slate-300">
              Advertisement Format *
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {AD_TYPES.map((typeOption) => {
                const selected = form.adType === typeOption.value;
                return (
                  <button
                    key={typeOption.value}
                    type="button"
                    onClick={() => handleAdTypeChange(typeOption.value)}
                    className={`flex items-center justify-between rounded-md border px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-orange-500 bg-orange-50 text-orange-800 dark:border-orange-500 dark:bg-orange-500/15 dark:text-orange-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-200'
                    }`}
                  >
                    <span className="font-semibold">{typeOption.label}</span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        selected ? 'bg-orange-600' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Advertisement Title *
              </label>
              <input
                type="text"
                name="title"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Festive Retail Billing Offer"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {formErrors.title && <p className="mt-1 text-rose-600">{formErrors.title}</p>}
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Advertiser Name *
              </label>
              <input
                type="text"
                name="advertiserName"
                value={form.advertiserName}
                onChange={(e) => setForm((p) => ({ ...p, advertiserName: e.target.value }))}
                placeholder="e.g. Bharat Pay POS"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {formErrors.advertiserName && (
                <p className="mt-1 text-rose-600">{formErrors.advertiserName}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Advertiser Email
              </label>
              <input
                type="email"
                name="advertiserEmail"
                value={form.advertiserEmail}
                onChange={(e) => setForm((p) => ({ ...p, advertiserEmail: e.target.value }))}
                placeholder="contact@advertiser.com"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {formErrors.advertiserEmail && (
                <p className="mt-1 text-rose-600">{formErrors.advertiserEmail}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Advertiser Phone
              </label>
              <input
                type="tel"
                name="advertiserPhone"
                value={form.advertiserPhone}
                onChange={(e) => setForm((p) => ({ ...p, advertiserPhone: e.target.value }))}
                placeholder="+91 9876543210"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
            </div>
          </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Destination Redirect URL *
              </label>
              <input
                type="url"
                name="redirectUrl"
                value={form.redirectUrl}
                onChange={(e) => setForm((p) => ({ ...p, redirectUrl: e.target.value }))}
                placeholder="https://example.com/offer"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {formErrors.redirectUrl && (
                <p className="mt-1 text-rose-600">{formErrors.redirectUrl}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                  Short Promotional Copy (Optional)
                </label>
                <input
                  type="text"
                  name="description"
                  maxLength={400}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Optional subtitle shown in banners and interstitials"
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                  CTA Button Text
                </label>
                <input
                  type="text"
                  name="ctaText"
                  maxLength={40}
                  value={form.ctaText}
                  onChange={(e) => setForm((p) => ({ ...p, ctaText: e.target.value }))}
                  placeholder="Learn More"
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
                />
              </div>
            </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Start Date *
              </label>
              <input
                type="date"
                name="startDate"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {formErrors.startDate && <p className="mt-1 text-rose-600">{formErrors.startDate}</p>}
            </div>

            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Expiry Date *
              </label>
              <input
                type="date"
                name="expiryDate"
                value={form.expiryDate}
                onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {formErrors.expiryDate && (
                <p className="mt-1 text-rose-600">{formErrors.expiryDate}</p>
              )}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block font-medium text-slate-700 dark:text-slate-300">
              Placements *
            </span>
            {form.adType === 'fullscreen' ? (
              <div className="rounded-md border border-purple-200 bg-purple-50 px-3 py-2 text-xs text-purple-800 dark:border-purple-500/30 dark:bg-purple-500/10 dark:text-purple-200">
                Full-Screen Interstitial Overlay (automatically scheduled across eligible Vyapix routes respecting the hourly frequency cap).
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {BANNER_PLACEMENTS.map((p) => (
                  <label
                    key={p.value}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-[#334155] dark:hover:bg-[#1c2434]"
                  >
                    <input
                      type="checkbox"
                      checked={form.placements.includes(p.value)}
                      onChange={() => handlePlacementToggle(p.value)}
                      className="h-3.5 w-3.5 accent-orange-600"
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{p.label}</span>
                  </label>
                ))}
              </div>
            )}
            {formErrors.placements && (
              <p className="mt-1 text-rose-600">{formErrors.placements}</p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block font-medium text-slate-700 dark:text-slate-300">
              Banner Creative (JPG/PNG/WEBP, max 5MB) {editingAd ? '' : '*'}
            </span>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center hover:border-orange-400 dark:border-[#334155] dark:bg-[#1c2434]">
              <Upload className="h-5 w-5 text-orange-600" />
              <span className="mt-1.5 font-medium text-slate-700 dark:text-slate-200">
                {bannerFile ? bannerFile.name : 'Click to upload banner image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {bannerPreview && (
              <div className="mt-3 overflow-hidden rounded-md border border-slate-200 dark:border-[#334155]">
                <img
                  src={bannerPreview}
                  alt="Banner preview"
                  className="max-h-40 w-full object-cover"
                />
              </div>
            )}
            {formErrors.banner && <p className="mt-1 text-rose-600">{formErrors.banner}</p>}
          </div>

          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#252f42] dark:bg-[#1c2434]">
            <span className="block font-medium text-slate-700 dark:text-slate-300">
              Shop Targeting
            </span>
            <div className="flex flex-wrap gap-4">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="shopTargetingMode"
                  checked={form.shopTargetingMode === 'all'}
                  onChange={() => setForm((p) => ({ ...p, shopTargetingMode: 'all', targetShopIds: [] }))}
                  className="accent-orange-600"
                />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  All Eligible Shops & Public Pages
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="shopTargetingMode"
                  checked={form.shopTargetingMode === 'selected'}
                  onChange={() => setForm((p) => ({ ...p, shopTargetingMode: 'selected' }))}
                  className="accent-orange-600"
                />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Selected Shops Only
                </span>
              </label>
            </div>

            {form.shopTargetingMode === 'selected' && (
              <div className="space-y-2 pt-2">
                <input
                  type="text"
                  value={shopSearch}
                  onChange={(e) => setShopSearch(e.target.value)}
                  placeholder="Filter shops by name or ID..."
                  className="h-8 w-full rounded border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                />
                <div className="max-h-36 space-y-1 overflow-y-auto rounded border border-slate-200 bg-white p-2 dark:border-[#334155] dark:bg-[#131926]">
                  {shopsList
                    .filter((s) => {
                      const q = shopSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        s.shopName.toLowerCase().includes(q) ||
                        s.shopId.toLowerCase().includes(q)
                      );
                    })
                    .map((s) => {
                      const checked = form.targetShopIds.includes(s.shopId);
                      return (
                        <label
                          key={s.shopId}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1 hover:bg-slate-50 dark:hover:bg-[#1c2434]"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setForm((p) => ({
                                  ...p,
                                  targetShopIds: checked
                                    ? p.targetShopIds.filter((id) => id !== s.shopId)
                                    : [...p.targetShopIds, s.shopId],
                                }))
                              }
                              className="accent-orange-600"
                            />
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {s.shopName}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">{s.shopId}</span>
                        </label>
                      );
                    })}
                </div>
                {formErrors.targetShopIds && (
                  <p className="text-rose-600">{formErrors.targetShopIds}</p>
                )}
              </div>
            )}
          </div>

          {bannerPreview && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#252f42] dark:bg-[#1c2434]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Pre-Publish Preview (No real impressions counted)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFormPreviewOpen((p) => !p);
                      setPreviewViewport('desktop');
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-200"
                  >
                    <Eye className="h-3 w-3" />
                    {formPreviewOpen ? 'Hide Preview' : 'Show Live Preview'}
                  </button>
                </div>
              </div>

              {formPreviewOpen && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('desktop')}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold ${
                        previewViewport === 'desktop'
                          ? 'bg-orange-600 text-white'
                          : 'bg-white text-slate-600 dark:bg-[#131926] dark:text-slate-300'
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('mobile')}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold ${
                        previewViewport === 'mobile'
                          ? 'bg-orange-600 text-white'
                          : 'bg-white text-slate-600 dark:bg-[#131926] dark:text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-3 w-3" />
                      Mobile
                    </button>
                  </div>

                  <AdPreviewFrame
                    viewport={previewViewport}
                    ad={{
                      title: form.title,
                      description: form.description,
                      ctaText: form.ctaText,
                      adType: form.adType,
                      advertiserName: form.advertiserName,
                      placements: form.placements,
                      allowDismiss: form.allowDismiss,
                      closeDelaySeconds: form.closeDelaySeconds,
                      fullscreenCooldownMinutes: form.fullscreenCooldownMinutes,
                      imageUrl: bannerPreview,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#252f42] dark:bg-[#1c2434] sm:grid-cols-2">
            <div>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.allowDismiss}
                  onChange={(e) => setForm((p) => ({ ...p, allowDismiss: e.target.checked }))}
                  className="h-4 w-4 accent-orange-600"
                />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Allow visitors to close this advertisement
                </span>
              </label>

              {form.allowDismiss && (
                <div className="mt-2.5">
                  <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                    Close Button Delay (seconds, 0–30)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    name="closeDelaySeconds"
                    value={form.closeDelaySeconds}
                    onChange={(e) => setForm((p) => ({ ...p, closeDelaySeconds: e.target.value }))}
                    className="h-8 w-28 rounded border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                  />
                  {formErrors.closeDelaySeconds && (
                    <p className="mt-1 text-rose-600">{formErrors.closeDelaySeconds}</p>
                  )}
                </div>
              )}
            </div>

            {form.adType === 'fullscreen' && (
              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                  Full-Screen Display Cooldown (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  name="fullscreenCooldownMinutes"
                  value={form.fullscreenCooldownMinutes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, fullscreenCooldownMinutes: e.target.value }))
                  }
                  className="h-8 w-32 rounded border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Default is 60 minutes (max 1 full-screen ad per hour per visitor).
                </p>
                {formErrors.fullscreenCooldownMinutes && (
                  <p className="mt-1 text-rose-600">{formErrors.fullscreenCooldownMinutes}</p>
                )}
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-4 w-4 accent-orange-600"
            />
            <span className="font-medium text-slate-800 dark:text-slate-200">
              Advertisement enabled (eligible for display within active date range)
            </span>
          </label>
        </form>
      </FormModal>

      <FormModal
        isOpen={Boolean(previewAd)}
        onClose={() => setPreviewAd(null)}
        title="Advertisement Preview"
        subtitle={previewAd ? `${previewAd.title} — ${previewAd.advertiserName}` : ''}
        maxWidth="max-w-xl"
      >
        {previewAd && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                    previewViewport === 'desktop'
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-300'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop View
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                    previewViewport === 'mobile'
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile View
                </button>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                Preview does not track metrics
              </span>
            </div>

            <AdPreviewFrame
              viewport={previewViewport}
              ad={{
                ...previewAd,
                imageUrl: previewAd.banner?.url,
              }}
            />

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Window: {formatDate(previewAd.startDate)} – {formatDate(previewAd.expiryDate)}
              </span>
              <a
                href={previewAd.redirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
              >
                Visit Target URL
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </FormModal>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Advertisement"
        message={`Permanently delete "${deleteTarget?.title}" and its Cloudinary creative? Historical stat entries for this campaign will also be removed.`}
        confirmText="Delete"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
};

export default AdvertisementsPage;
