import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Globe, Info, Save } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SkeletonLoader from '../components/SkeletonLoader';
import ErrorState from '../components/ErrorState';
import { useToast } from '../context/ToastContext';
import adminPlatformService from '../services/adminPlatformService';
import { formatDateTime } from '../utils/formatters';

const SLOT_FIELDS = [
  { key: 'homeTop', label: 'Home Top Ad Slot ID', placeholder: 'e.g. 1234567890' },
  { key: 'homeMid', label: 'Home Mid Ad Slot ID', placeholder: 'e.g. 2345678901' },
  { key: 'featuresInline', label: 'Features Inline Ad Slot ID', placeholder: 'e.g. 3456789012' },
  { key: 'pricingInline', label: 'Pricing Inline Ad Slot ID', placeholder: 'e.g. 4567890123' },
  { key: 'publicFooter', label: 'Public Footer Ad Slot ID', placeholder: 'e.g. 5678901234' },
];

export const AdSensePage = () => {
  const { success, error } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [meta, setMeta] = useState({ lastValidatedAt: null, updatedAt: null });

  const [form, setForm] = useState({
    enabled: false,
    publisherId: '',
    autoAdsEnabled: false,
    complianceAcknowledged: false,
    notes: '',
    slots: {
      homeTop: '',
      homeMid: '',
      featuresInline: '',
      pricingInline: '',
      publicFooter: '',
    },
  });

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminPlatformService.getAdSense();
      const cfg = res?.data?.adsense;
      if (cfg) {
        setForm({
          enabled: Boolean(cfg.enabled),
          publisherId: cfg.publisherId || '',
          autoAdsEnabled: Boolean(cfg.autoAdsEnabled),
          complianceAcknowledged: Boolean(cfg.complianceAcknowledged),
          notes: cfg.notes || '',
          slots: {
            homeTop: cfg.slots?.homeTop || '',
            homeMid: cfg.slots?.homeMid || '',
            featuresInline: cfg.slots?.featuresInline || '',
            pricingInline: cfg.slots?.pricingInline || '',
            publicFooter: cfg.slots?.publicFooter || '',
          },
        });
        setMeta({ lastValidatedAt: cfg.lastValidatedAt, updatedAt: cfg.updatedAt });
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load AdSense configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;

    const errs = {};
    const pub = form.publisherId.trim();
    if (pub && !/^ca-pub-\d{16}$/.test(pub)) {
      errs.publisherId = 'Format must match ca-pub-XXXXXXXXXXXXXXXX (16 numeric digits)';
    }
    if (form.enabled && !pub) {
      errs.publisherId = 'Publisher ID is required when enabling Google AdSense';
    }
    if (form.enabled && !form.complianceAcknowledged) {
      errs.complianceAcknowledged = 'Acknowledge Google AdSense publisher policy requirements';
    }

    for (const s of SLOT_FIELDS) {
      const v = form.slots[s.key].trim();
      if (v && !/^\d{8,14}$/.test(v)) {
        errs[`slots.${s.key}`] = 'Slot ID must contain 8–14 numeric digits';
      }
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      const res = await adminPlatformService.updateAdSense(form);
      if (res?.data?.adsense) {
        setMeta({
          lastValidatedAt: res.data.adsense.lastValidatedAt,
          updatedAt: res.data.adsense.updatedAt,
        });
      }
      success('Google AdSense configuration saved');
    } catch (err) {
      if (err?.data?.errors) setErrors(err.data.errors);
      error(err?.message || 'Failed to update AdSense configuration');
    } finally {
      setSaving(false);
    }
  };

  const configuredSlotsCount = Object.values(form.slots).filter((v) => v.trim()).length;

  return (
    <div>
      <PageHeader
        title="Google AdSense"
        description="Configure Google AdSense Publisher ID, placement ad unit slots, and public monetization status."
      />

      {loading ? (
        <SkeletonLoader variant="card" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={fetchConfig} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSave}
            className="space-y-5 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-[#252f42] dark:bg-[#131926]"
          >
            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-3 dark:border-[#252f42] dark:bg-[#1c2434]">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Enable Google AdSense Serving
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Only serves slots on public Vyapix content pages when approved by Google.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
                aria-label="Enable Google AdSense"
                className="h-4 w-4 accent-orange-600"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Google AdSense Publisher ID
              </label>
              <input
                type="text"
                value={form.publisherId}
                onChange={(e) => setForm((p) => ({ ...p, publisherId: e.target.value }))}
                placeholder="ca-pub-1234567890123456"
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
              {errors.publisherId && (
                <p className="mt-1 text-xs text-rose-600">{errors.publisherId}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {SLOT_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    value={form.slots[field.key]}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        slots: { ...p.slots, [field.key]: e.target.value },
                      }))
                    }
                    placeholder={field.placeholder}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
                  />
                  {errors[`slots.${field.key}`] && (
                    <p className="mt-1 text-xs text-rose-600">{errors[`slots.${field.key}`]}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-1 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.autoAdsEnabled}
                  onChange={(e) => setForm((p) => ({ ...p, autoAdsEnabled: e.target.checked }))}
                  className="h-4 w-4 accent-orange-600"
                />
                <span>Allow AdSense Auto Ads script initialization on approved public content routes</span>
              </label>

              <label className="flex cursor-pointer items-start gap-2 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.complianceAcknowledged}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, complianceAcknowledged: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 accent-orange-600"
                />
                <span>
                  I confirm ads are excluded from login, registration, and authenticated SaaS screens
                  per Google Publisher Policies.
                </span>
              </label>
              {errors.complianceAcknowledged && (
                <p className="text-rose-600">{errors.complianceAcknowledged}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Verification / Review Notes
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Track ads.txt upload or Google Search Console verification status..."
                className="w-full rounded-md border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save AdSense Settings'}
              </button>
            </div>
          </form>

          <aside className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-[#252f42] dark:bg-[#131926]">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-orange-600" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Integration Status
                </h2>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Serving Status</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      form.enabled
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-700/40 dark:text-slate-300'
                    }`}
                  >
                    {form.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Configured Slots</span>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {configuredSlotsCount} / {SLOT_FIELDS.length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Last Validated</span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {formatDateTime(meta.lastValidatedAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="space-y-1.5 leading-relaxed">
                  <p className="font-semibold">Google Policy & Approval Notice</p>
                  <p>
                    Configuring a Publisher ID prepares integration hooks on public Vyapix marketing
                    pages only. Google AdSense independently reviews site content, traffic, and{' '}
                    <code className="font-mono">ads.txt</code> before approving ad serving.
                  </p>
                  <div className="flex items-center gap-1.5 pt-1 font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Auth & POS pages remain strictly ad-free</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default AdSensePage;
