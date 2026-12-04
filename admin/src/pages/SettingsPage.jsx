import React, { useCallback, useEffect, useState } from 'react';
import { Save, Settings as SettingsIcon } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SkeletonLoader from '../components/SkeletonLoader';
import ErrorState from '../components/ErrorState';
import { useToast } from '../context/ToastContext';
import adminPlatformService from '../services/adminPlatformService';

export const SettingsPage = () => {
  const { success, error } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    portalName: 'Vyapix Admin',
    supportEmail: '',
    adsEnabledGlobally: true,
    maxAdsPerPlacement: 2,
    impressionCooldownSeconds: 30,
    sessionHours: 12,
    rememberSessionDays: 7,
  });

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminPlatformService.getSettings();
      if (res?.success && res.data?.settings) {
        setForm({
          portalName: res.data.settings.portalName || 'Vyapix Admin',
          supportEmail: res.data.settings.supportEmail || '',
          adsEnabledGlobally: Boolean(res.data.settings.adsEnabledGlobally),
          maxAdsPerPlacement: res.data.settings.maxAdsPerPlacement ?? 2,
          impressionCooldownSeconds: res.data.settings.impressionCooldownSeconds ?? 30,
          sessionHours: res.data.settings.sessionHours ?? 12,
          rememberSessionDays: res.data.settings.rememberSessionDays ?? 7,
        });
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load portal settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setErrors({});
    try {
      await adminPlatformService.updateSettings({
        portalName: form.portalName.trim(),
        supportEmail: form.supportEmail.trim(),
        adsEnabledGlobally: form.adsEnabledGlobally,
        maxAdsPerPlacement: Number(form.maxAdsPerPlacement),
        impressionCooldownSeconds: Number(form.impressionCooldownSeconds),
        sessionHours: Number(form.sessionHours),
        rememberSessionDays: Number(form.rememberSessionDays),
      });
      success('Platform settings saved');
    } catch (err) {
      if (err?.data?.errors) setErrors(err.data.errors);
      error(err?.message || 'Unable to update settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Platform Settings"
        description="Configure global public advertisement serving switches, rate safeguards, and Super Admin session durations."
      />

      {loading ? (
        <SkeletonLoader variant="card" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={fetchSettings} />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl space-y-5 rounded-lg border border-slate-200 bg-white p-6 dark:border-[#252f42] dark:bg-[#131926]"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-[#252f42]">
            <SettingsIcon className="h-4 w-4 text-orange-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ad Delivery & Security Controls
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Portal Display Title
              </label>
              <input
                type="text"
                value={form.portalName}
                onChange={(e) => setForm((p) => ({ ...p, portalName: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.portalName && <p className="mt-1 text-xs text-rose-600">{errors.portalName}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Operations Support Email
              </label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm((p) => ({ ...p, supportEmail: e.target.value }))}
                placeholder="ops@vyapix.com"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.supportEmail && (
                <p className="mt-1 text-xs text-rose-600">{errors.supportEmail}</p>
              )}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-3 dark:border-[#252f42] dark:bg-[#1c2434]">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Global Public Advertisement Master Switch
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Disable immediately to pause all custom banner and AdSense rendering across public pages.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.adsEnabledGlobally}
              onChange={(e) => setForm((p) => ({ ...p, adsEnabledGlobally: e.target.checked }))}
              className="h-4 w-4 accent-orange-600"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Max Ads Per Placement (1–10)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.maxAdsPerPlacement}
                onChange={(e) => setForm((p) => ({ ...p, maxAdsPerPlacement: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.maxAdsPerPlacement && (
                <p className="mt-1 text-xs text-rose-600">{errors.maxAdsPerPlacement}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Impression Dedupe Cooldown (seconds)
              </label>
              <input
                type="number"
                min={5}
                max={3600}
                value={form.impressionCooldownSeconds}
                onChange={(e) =>
                  setForm((p) => ({ ...p, impressionCooldownSeconds: e.target.value }))
                }
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.impressionCooldownSeconds && (
                <p className="mt-1 text-xs text-rose-600">{errors.impressionCooldownSeconds}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Standard Session Lifetime (hours, 1–168)
              </label>
              <input
                type="number"
                min={1}
                max={168}
                value={form.sessionHours}
                onChange={(e) => setForm((p) => ({ ...p, sessionHours: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.sessionHours && (
                <p className="mt-1 text-xs text-rose-600">{errors.sessionHours}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Trusted Workstation Session (days, 1–30)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={form.rememberSessionDays}
                onChange={(e) => setForm((p) => ({ ...p, rememberSessionDays: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.rememberSessionDays && (
                <p className="mt-1 text-xs text-rose-600">{errors.rememberSessionDays}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Platform Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default SettingsPage;
