import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Globe,
  Layers,
  Lock,
  Megaphone,
  Power,
  Save,
  ShieldAlert,
  Store,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SkeletonLoader from '../components/SkeletonLoader';
import ErrorState from '../components/ErrorState';
import ConfirmationModal from '../components/ConfirmationModal';
import { useToast } from '../context/ToastContext';
import adminPlatformService from '../services/adminPlatformService';
import { AD_PLACEMENTS, formatDateTime } from '../utils/formatters';

const PAGE_GROUPS = [
  {
    key: 'publicPages',
    title: 'Public Website Pages',
    description: 'Home, About, Contact, Features, Solutions, and Pricing.',
    adSenseAllowed: true,
  },
  {
    key: 'dashboardPages',
    title: 'Shop Owner Dashboard',
    description: 'Authenticated /dashboard overview (Custom Advertisements only; AdSense prohibited).',
    adSenseAllowed: false,
  },
  {
    key: 'cataloguePages',
    title: 'Catalogue & Product Pages',
    description: 'Authenticated /products and /archived pages (Custom Advertisements only).',
    adSenseAllowed: false,
  },
  {
    key: 'invoiceHistoryPages',
    title: 'Invoice History Pages',
    description: 'Authenticated /invoices listing pages (Custom Advertisements only).',
    adSenseAllowed: false,
  },
];

export const AdControlCenterPage = () => {
  const { success, error } = useToast();

  const [control, setControl] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [shopSummary, setShopSummary] = useState({ totalShops: 0, enabledShops: 0, disabledShops: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmSwitch, setConfirmSwitch] = useState(null);
  const [deliveryForm, setDeliveryForm] = useState({
    bannerRotationIntervalSeconds: 15,
    bannerCloseCooldownSeconds: 120,
    bannerAutoRotationEnabled: true,
    bannerCloseButtonEnabled: true,
    bannerCloseDelaySeconds: 5,
    fullscreenDisplayFrequencyMinutes: 60,
    fullscreenCloseDelaySeconds: 5,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [ctrlRes, logsRes, shopsRes] = await Promise.all([
        adminPlatformService.getGlobalAdControl(),
        adminPlatformService.getActivityLogs({ page: 1, limit: 8 }),
        adminPlatformService.listShops({ page: 1, limit: 1 }),
      ]);
      if (ctrlRes?.success) {
        const nextCtrl = ctrlRes.data?.control || null;
        setControl(nextCtrl);
        if (nextCtrl) {
          setDeliveryForm({
            bannerRotationIntervalSeconds: nextCtrl.bannerRotationIntervalSeconds ?? 15,
            bannerCloseCooldownSeconds: nextCtrl.bannerCloseCooldownSeconds ?? 120,
            bannerAutoRotationEnabled: nextCtrl.bannerAutoRotationEnabled !== false,
            bannerCloseButtonEnabled: nextCtrl.bannerCloseButtonEnabled !== false,
            bannerCloseDelaySeconds: nextCtrl.bannerCloseDelaySeconds ?? 5,
            fullscreenDisplayFrequencyMinutes: nextCtrl.fullscreenDisplayFrequencyMinutes ?? 60,
            fullscreenCloseDelaySeconds: nextCtrl.fullscreenCloseDelaySeconds ?? 5,
          });
        }
      }
      if (logsRes?.success) {
        setRecentLogs(logsRes.data?.logs || []);
      }
      if (shopsRes?.success && shopsRes.data?.summary) {
        setShopSummary(shopsRes.data.summary);
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load Advertisement Control Center');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const applyControlUpdate = async (patchPayload, toastMessage) => {
    setSaving(true);
    try {
      const res = await adminPlatformService.updateGlobalAdControl(patchPayload);
      if (res?.success && res.data?.control) {
        setControl(res.data.control);
      }
      success(toastMessage || 'Advertisement control updated');
      const logsRes = await adminPlatformService.getActivityLogs({ page: 1, limit: 8 });
      if (logsRes?.success) {
        setRecentLogs(logsRes.data?.logs || []);
      }
    } catch (err) {
      error(err?.message || 'Unable to update global advertisement control');
    } finally {
      setSaving(false);
      setConfirmSwitch(null);
    }
  };

  const requestSwitchToggle = (field, label, nextValue, description) => {
    setConfirmSwitch({
      field,
      label,
      nextValue,
      description,
    });
  };

  const handleTogglePlacement = (placementKey) => {
    if (!control) return;
    const current = control.activePlacements || [];
    const exists = current.includes(placementKey);
    if (exists && current.length === 1) {
      error('At least one placement must remain active');
      return;
    }
    const next = exists ? current.filter((p) => p !== placementKey) : [...current, placementKey];
    setControl((prev) => ({ ...prev, activePlacements: next }));
  };

  const handleSavePlacementsAndPages = async () => {
    if (!control || saving) return;
    await applyControlUpdate(
      {
        activePlacements: control.activePlacements,
        stickyAllowDismiss: control.stickyAllowDismiss,
        eligiblePageGroups: control.eligiblePageGroups,
      },
      'Placement & page eligibility settings saved'
    );
  };

  const masterOn = Boolean(control?.adsEnabledGlobally);

  return (
    <div>
      <PageHeader
        title="Ad Control Center"
        description="Centralized governance for platform-wide advertisements, Google AdSense, eligible routes, and placements."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/shop-ads"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-200"
            >
              <Store className="h-3.5 w-3.5 text-orange-600" />
              Shop Ad Controls
            </Link>
            <Link
              to="/advertisements"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-700"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Manage Campaigns
            </Link>
          </div>
        }
      />

      {loading ? (
        <SkeletonLoader variant="card" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={loadData} />
      ) : (
        <div className="space-y-6">
          {!masterOn && (
            <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <p className="font-semibold">
                  Master Advertisement Switch is OFF — all custom ads and AdSense scripts are halted platform-wide.
                </p>
                <p className="mt-0.5 text-rose-700/90 dark:text-rose-300/90">
                  Existing campaign records and shop-level settings remain preserved and will resume per their individual states when re-enabled.
                </p>
              </div>
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Global Switch 1
                  </span>
                  <h2 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Master Advertisements
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    control.adsEnabledGlobally
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
                  }`}
                >
                  {control.adsEnabledGlobally ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-2 min-h-10 text-xs text-slate-500 dark:text-slate-400">
                Overrides all Custom Ads, AdSense scripts, and shop-level preferences immediately.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  requestSwitchToggle(
                    'adsEnabledGlobally',
                    control.adsEnabledGlobally
                      ? 'Turn OFF Master Advertisements'
                      : 'Turn ON Master Advertisements',
                    !control.adsEnabledGlobally,
                    control.adsEnabledGlobally
                      ? 'All custom advertisements and Google AdSense scripts across Vyapix will immediately stop rendering. Existing campaign and shop data will remain preserved.'
                      : 'Eligible custom advertisements and configured public AdSense slots will resume according to their active schedules and individual shop settings.'
                  )
                }
                className={`mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                  control.adsEnabledGlobally
                    ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {control.adsEnabledGlobally ? 'Stop All Platform Ads' : 'Enable Master Ads'}
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Global Switch 2
                  </span>
                  <h2 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Custom Advertisements
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    control.customAdsEnabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                  }`}
                >
                  {control.customAdsEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-2 min-h-10 text-xs text-slate-500 dark:text-slate-400">
                Controls first-party uploaded banner campaigns across all configured placements.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  requestSwitchToggle(
                    'customAdsEnabled',
                    control.customAdsEnabled ? 'Disable Custom Ads' : 'Enable Custom Ads',
                    !control.customAdsEnabled,
                    control.customAdsEnabled
                      ? 'Custom promotional banners will pause without affecting campaign schedules or Google AdSense.'
                      : 'Eligible active custom campaigns will become visible where Master and Shop switches allow.'
                  )
                }
                className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-200"
              >
                <Megaphone className="h-3.5 w-3.5 text-orange-600" />
                {control.customAdsEnabled ? 'Pause Custom Ads' : 'Enable Custom Ads'}
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Global Switch 3
                  </span>
                  <h2 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Google AdSense
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    control.googleAdSenseEnabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300'
                  }`}
                >
                  {control.googleAdSenseEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-2 min-h-10 text-xs text-slate-500 dark:text-slate-400">
                Permitted solely on approved public content pages when configured with a Publisher ID.
              </p>
              {control.adSenseReady ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    requestSwitchToggle(
                      'googleAdSenseEnabled',
                      control.googleAdSenseEnabled ? 'Disable Google AdSense' : 'Enable Google AdSense',
                      !control.googleAdSenseEnabled,
                      control.googleAdSenseEnabled
                        ? 'Google AdSense script injection will immediately stop on all public pages.'
                        : 'Google AdSense will load on approved public content pages where no custom ad occupies the slot.'
                    )
                  }
                  className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-200"
                >
                  <Globe className="h-3.5 w-3.5 text-orange-600" />
                  {control.googleAdSenseEnabled ? 'Disable AdSense' : 'Enable AdSense'}
                </button>
              ) : (
                <Link
                  to="/adsense"
                  className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Configure Publisher ID
                </Link>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Global Switch 4
                  </span>
                  <h2 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Public Website Ads
                  </h2>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    control.publicWebsiteAdsEnabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                  }`}
                >
                  {control.publicWebsiteAdsEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-2 min-h-10 text-xs text-slate-500 dark:text-slate-400">
                Governs all advertisement rendering on Home, About, Contact, Features, Solutions, and Pricing.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  requestSwitchToggle(
                    'publicWebsiteAdsEnabled',
                    control.publicWebsiteAdsEnabled
                      ? 'Disable Public Website Ads'
                      : 'Enable Public Website Ads',
                    !control.publicWebsiteAdsEnabled,
                    control.publicWebsiteAdsEnabled
                      ? 'All custom ads and AdSense placements on public marketing pages will pause.'
                      : 'Public marketing pages will resume serving eligible advertisements.'
                  )
                }
                className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {control.publicWebsiteAdsEnabled ? 'Pause Public Web Ads' : 'Enable Public Web Ads'}
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#252f42]">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-orange-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Placement & Page Eligibility Controls
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSavePlacementsAndPages}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Rules'}
                </button>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Active Placements
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {AD_PLACEMENTS.map((p) => {
                    const checked = (control.activePlacements || []).includes(p.value);
                    return (
                      <label
                        key={p.value}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50 dark:border-[#334155] dark:hover:bg-[#1c2434]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleTogglePlacement(p.value)}
                          className="h-3.5 w-3.5 accent-orange-600"
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {p.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-[#252f42] dark:bg-[#1c2434]">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Allow visitors to close dismissible sticky banners
                  </span>
                  <p className="text-slate-500 dark:text-slate-400">
                    Shows a clear close button on sticky bottom and inline banners when enabled on the campaign.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(control.stickyAllowDismiss)}
                  onChange={(e) =>
                    setControl((prev) => ({ ...prev, stickyAllowDismiss: e.target.checked }))
                  }
                  className="h-4 w-4 accent-orange-600"
                />
              </label>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Eligible Page Groups
                </h3>
                <div className="space-y-2">
                  {PAGE_GROUPS.map((group) => (
                    <label
                      key={group.key}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-slate-200 px-3.5 py-2.5 text-xs dark:border-[#334155]"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {group.title}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">{group.description}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(control.eligiblePageGroups?.[group.key])}
                        onChange={(e) =>
                          setControl((prev) => ({
                            ...prev,
                            eligiblePageGroups: {
                              ...(prev.eligiblePageGroups || {}),
                              [group.key]: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 accent-orange-600"
                      />
                    </label>
                  ))}

                  <div className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-[#252f42] dark:bg-[#1c2434]">
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Protected Operational & Security Routes (Always Excluded)
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Billing/POS, Sub-Accounts, Profile, Auth (Login/Register/OTP), and Admin Portal never render advertisements.
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                      Locked Off
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[#252f42]">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-orange-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Shop Ad Summary
                  </h2>
                </div>
                <Link
                  to="/shop-ads"
                  className="text-xs font-semibold text-orange-600 hover:underline"
                >
                  Manage Shops →
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
                  <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {shopSummary.totalShops}
                  </p>
                  <p className="text-[11px] text-slate-500">Total Shops</p>
                </div>
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                  <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {shopSummary.enabledShops}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">Enabled</p>
                </div>
                <div className="rounded-md border border-rose-200 bg-rose-50 p-2.5 dark:border-rose-500/25 dark:bg-rose-500/10">
                  <p className="text-lg font-bold tabular-nums text-rose-700 dark:text-rose-400">
                    {shopSummary.disabledShops}
                  </p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">Stopped</p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 dark:border-[#252f42]">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Activity className="h-4 w-4 text-orange-600" />
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Recent Control Activity
                    </h3>
                  </div>
                  <Link
                    to="/activity-logs"
                    className="text-[11px] font-semibold text-orange-600 hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {recentLogs.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-[#252f42]">
                    {recentLogs.map((log) => (
                      <div key={log._id} className="py-2 text-xs">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {log.description}
                        </p>
                        <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-mono">{log.action}</span>
                          <span>{formatDateTime(log.createdAt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No activity recorded yet.
                  </p>
                )}
              </div>
            </section>
          </div>

          <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-[#252f42]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Delivery Engine & Frequency Settings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure centralized banner queue rotation, 2-minute close cooldown, and full-screen interstitial frequency.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  applyControlUpdate(
                    {
                      bannerRotationIntervalSeconds: Number(deliveryForm.bannerRotationIntervalSeconds),
                      bannerCloseCooldownSeconds: Number(deliveryForm.bannerCloseCooldownSeconds),
                      bannerAutoRotationEnabled: deliveryForm.bannerAutoRotationEnabled,
                      bannerCloseButtonEnabled: deliveryForm.bannerCloseButtonEnabled,
                      bannerCloseDelaySeconds: Number(deliveryForm.bannerCloseDelaySeconds),
                      fullscreenDisplayFrequencyMinutes: Number(
                        deliveryForm.fullscreenDisplayFrequencyMinutes
                      ),
                      fullscreenCloseDelaySeconds: Number(deliveryForm.fullscreenCloseDelaySeconds),
                    },
                    'Delivery engine settings saved'
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                Save Delivery Settings
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-[#252f42] dark:bg-[#1c2434]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  Banner Settings
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Rotation Interval (sec)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={300}
                      value={deliveryForm.bannerRotationIntervalSeconds}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          bannerRotationIntervalSeconds: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Close Cooldown (sec)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={3600}
                      value={deliveryForm.bannerCloseCooldownSeconds}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          bannerCloseCooldownSeconds: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Close Delay (sec)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={deliveryForm.bannerCloseDelaySeconds}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          bannerCloseDelaySeconds: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-5 pt-1 text-xs">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={deliveryForm.bannerAutoRotationEnabled}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          bannerAutoRotationEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Enable Automatic Rotation
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={deliveryForm.bannerCloseButtonEnabled}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          bannerCloseButtonEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Enable Close Button
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-[#252f42] dark:bg-[#1c2434]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-700 dark:text-purple-400">
                  Full-Screen Settings
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Display Frequency (minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={deliveryForm.fullscreenDisplayFrequencyMinutes}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          fullscreenDisplayFrequencyMinutes: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Close Button Delay (sec)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={deliveryForm.fullscreenCloseDelaySeconds}
                      onChange={(e) =>
                        setDeliveryForm((p) => ({
                          ...p,
                          fullscreenCloseDelaySeconds: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 dark:border-[#334155] dark:bg-[#131926] dark:text-slate-100"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Default is 60 minutes frequency cap and 5-second close delay, isolated from banner cooldowns.
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(confirmSwitch)}
        onClose={() => setConfirmSwitch(null)}
        onConfirm={() =>
          confirmSwitch &&
          applyControlUpdate(
            { [confirmSwitch.field]: confirmSwitch.nextValue },
            `${confirmSwitch.label} saved`
          )
        }
        title={confirmSwitch?.label || 'Confirm Global Change'}
        message={confirmSwitch?.description || ''}
        confirmText={confirmSwitch?.nextValue ? 'Enable' : 'Turn OFF'}
        variant={confirmSwitch?.nextValue ? 'primary' : 'danger'}
        loading={saving}
      />
    </div>
  );
};

export default AdControlCenterPage;
