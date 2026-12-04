import React from 'react';
import { Clock, ExternalLink } from 'lucide-react';
import { getPlacementLabel } from '../utils/formatters';

export const AdPreviewFrame = ({ ad, viewport = 'desktop' }) => {
  if (!ad) return null;

  const isMobile = viewport === 'mobile';
  const isFullscreen = ad.adType === 'fullscreen';
  const placements = Array.isArray(ad.placements) ? ad.placements : [];
  const isSticky = !isFullscreen && placements.includes('bottom_sticky');
  const closeDelay = Math.min(30, Math.max(0, Number(ad.closeDelaySeconds ?? 5)));
  const ctaLabel = ad.ctaText || 'Learn More';

  return (
    <div
      className={`mx-auto overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-[#334155] dark:bg-[#0f1624] ${
        isMobile ? 'max-w-[360px]' : 'w-full'
      }`}
    >
      <div className="mb-2 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
        <span className="font-semibold uppercase tracking-wider">
          {isFullscreen ? 'Full-Screen Interstitial' : 'Banner Format'} ·{' '}
          {isMobile ? 'Mobile' : 'Desktop'}
        </span>
        <span>
          {isFullscreen
            ? `Every ${ad.fullscreenCooldownMinutes ?? 60} mins`
            : placements.map((p) => getPlacementLabel(p)).join(', ') || 'Placement'}
        </span>
      </div>

      {isFullscreen ? (
        <div className="rounded-xl bg-slate-950/80 p-3 sm:p-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-[#2e2e2e] dark:bg-[#1a1a1a]">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2 dark:border-[#252f42] dark:bg-[#1c2434]">
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                  Sponsored
                </span>
                <span className="truncate text-[11px] text-slate-500 dark:text-slate-300">
                  {ad.advertiserName || 'Advertiser'}
                </span>
              </div>
              {ad.allowDismiss !== false && (
                <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:border-[#334155] dark:bg-[#252f42] dark:text-slate-300">
                  <Clock className="h-3 w-3" />
                  Close in {closeDelay}s
                </span>
              )}
            </div>

            <div className="flex max-h-48 items-center justify-center bg-slate-100 dark:bg-[#111622]">
              {ad.imageUrl ? (
                <img
                  src={ad.imageUrl}
                  alt={ad.title || 'Full-screen preview'}
                  className="max-h-48 w-full object-contain"
                />
              ) : (
                <span className="py-10 text-xs text-slate-400">Upload image creative</span>
              )}
            </div>

            <div className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                  {ad.title || 'Advertisement Title'}
                </p>
                {ad.description && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {ad.description}
                  </p>
                )}
              </div>
              <span className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white">
                {ctaLabel}
                <ExternalLink className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>
      ) : isSticky ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-md dark:border-[#2e2e2e] dark:bg-[#131926]">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {ad.imageUrl ? (
              <img
                src={ad.imageUrl}
                alt={ad.title || 'Sticky banner preview'}
                className={`shrink-0 rounded-lg object-cover ${
                  isMobile ? 'h-14 w-24' : 'h-16 w-36'
                }`}
              />
            ) : (
              <div className="h-14 w-24 shrink-0 rounded-lg bg-slate-200 dark:bg-slate-700" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                  Sponsored
                </span>
                <span className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                  {ad.advertiserName || 'Advertiser'}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                {ad.title || 'Advertisement Title'}
              </p>
              {!isMobile && ad.description && (
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {ad.description}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!isMobile && (
              <span className="rounded-md bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white dark:bg-orange-600">
                {ctaLabel}
              </span>
            )}
            {ad.allowDismiss !== false && (
              <span className="inline-flex h-6 items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-500 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-300">
                {closeDelay}s
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2e2e2e] dark:bg-[#131926]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-1 text-[10px] text-slate-500 dark:border-[#252f42] dark:bg-[#1c2434] dark:text-slate-400">
            <span className="font-semibold uppercase text-orange-600">
              Sponsored · {ad.advertiserName || 'Advertiser'}
            </span>
            {ad.allowDismiss !== false && <span>Close in {closeDelay}s</span>}
          </div>
          <div className={isMobile ? '' : 'grid grid-cols-[1.4fr_1fr] items-center'}>
            {ad.imageUrl && (
              <img
                src={ad.imageUrl}
                alt={ad.title || 'Banner preview'}
                className="h-36 w-full object-cover"
              />
            )}
            <div className="space-y-2 p-3">
              <p className="line-clamp-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                {ad.title || 'Advertisement Title'}
              </p>
              {ad.description && (
                <p className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                  {ad.description}
                </p>
              )}
              <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white dark:bg-orange-600">
                {ctaLabel}
                <ExternalLink className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdPreviewFrame;
