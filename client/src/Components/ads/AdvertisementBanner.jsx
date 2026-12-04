import React, { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import api from '../../services/api';
import { useAdDelivery } from '../../context/AdDeliveryContext';
import AdCloseControl from './AdCloseControl';

const sessionTrackedImpressions = new Set();

const hasAlreadyTrackedImpression = (adId) => {
  if (sessionTrackedImpressions.has(adId)) return true;
  try {
    return sessionStorage.getItem(`vyapix_ad_imp_${adId}`) === '1';
  } catch {
    return false;
  }
};

const markImpressionTracked = (adId) => {
  sessionTrackedImpressions.add(adId);
  try {
    sessionStorage.setItem(`vyapix_ad_imp_${adId}`, '1');
  } catch {
  }
};

export const AdvertisementBanner = ({
  placement = 'bottom_sticky',
  pageGroup = '',
  className = '',
}) => {
  const {
    slots,
    routeExcluded,
    registerPlacement,
    unregisterPlacement,
    dismissPlacementAd,
    reportBrokenPlacementAd,
  } = useAdDelivery();

  const slotContainerRef = useRef(null);
  const trackedRef = useRef(new Set());

  useEffect(() => {
    registerPlacement(placement, pageGroup);
    return () => unregisterPlacement(placement);
  }, [placement, pageGroup, registerPlacement, unregisterPlacement]);

  const slot = slots[placement];
  const queue = Array.isArray(slot?.queue) ? slot.queue : [];
  const inCooldown = Number(slot?.cooldownUntil || 0) > Date.now();
  const activeAd = !routeExcluded && !inCooldown && queue.length > 0 ? queue[0] : null;
  const activeAdId = activeAd?.id || '';

  useEffect(() => {
    if (!activeAdId || !slotContainerRef.current) return undefined;
    if (trackedRef.current.has(activeAdId) || hasAlreadyTrackedImpression(activeAdId)) {
      return undefined;
    }

    const sendImpression = () => {
      if (trackedRef.current.has(activeAdId) || hasAlreadyTrackedImpression(activeAdId)) {
        return;
      }
      trackedRef.current.add(activeAdId);
      markImpressionTracked(activeAdId);
      api.post(`/public/ads/${activeAdId}/impression`).catch(() => {});
    };

    if (typeof IntersectionObserver === 'undefined') {
      sendImpression();
      return undefined;
    }

    const threshold = placement === 'bottom_sticky' ? 0.1 : 0.35;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= threshold) {
            sendImpression();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold }
    );

    observer.observe(slotContainerRef.current);
    return () => observer.disconnect();
  }, [activeAdId, placement]);

  const handleAdClick = (adId) => {
    const baseUrl = String(api.defaults.baseURL || '/api').replace(/\/$/, '');
    const trackUrl = `${baseUrl}/public/ads/${adId}/click`;
    try {
      fetch(trackUrl, {
        method: 'POST',
        credentials: 'include',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
      }).catch(() => {});
    } catch {
    }
  };

  if (routeExcluded || !activeAd) {
    return null;
  }

  const ctaLabel = activeAd.ctaText || 'Learn More';
  const canDismiss = activeAd.allowDismiss !== false;
  const closeDelay = Math.min(30, Math.max(0, Number(activeAd.closeDelaySeconds ?? 5)));

  if (placement === 'bottom_sticky') {
    return (
      <>
        <div aria-hidden="true" className="h-28 w-full shrink-0 sm:h-32" />
        <aside
          ref={slotContainerRef}
          aria-label="Sponsored advertisement"
          data-placement="bottom_sticky"
          data-ad-id={activeAd.id}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-4"
        >
          <div className="pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-2xl border border-slate-200/95 bg-white/95 p-3 shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] backdrop-blur-sm transition-opacity duration-200 motion-reduce:transition-none dark:border-[#2e2e2e] dark:bg-[#1a1a1a]/95 sm:gap-4 sm:px-5 sm:py-3.5">
            <a
              href={activeAd.redirectUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => handleAdClick(activeAd.id)}
              className="group flex min-w-0 flex-1 items-center gap-3 sm:gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <img
                src={activeAd.bannerUrl}
                alt={activeAd.title}
                onError={() => reportBrokenPlacementAd(placement, activeAd.id)}
                className="h-16 w-28 shrink-0 rounded-xl border border-slate-200/80 bg-slate-100 object-cover sm:h-20 sm:w-44 md:h-24 md:w-64 lg:w-72"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
                    Sponsored
                  </span>
                  <span className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                    {activeAd.advertiserName}
                  </span>
                  {queue.length > 1 && (
                    <span className="text-[10px] font-medium tabular-nums text-slate-400">
                      1/{queue.length}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm font-bold text-slate-900 group-hover:text-orange-600 dark:text-slate-100 sm:text-base">
                  {activeAd.title}
                </p>
                {activeAd.description && (
                  <p className="mt-0.5 hidden truncate text-xs text-slate-600 dark:text-slate-300 md:block">
                    {activeAd.description}
                  </p>
                )}
              </div>
              <span className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-orange-600 dark:bg-orange-600 dark:hover:bg-orange-500 sm:inline-flex">
                <span>{ctaLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </span>
            </a>

            {canDismiss && (
              <AdCloseControl
                adId={activeAd.id}
                delaySeconds={closeDelay}
                visible={Boolean(activeAd)}
                onClose={() => dismissPlacementAd(placement, activeAd.id)}
              />
            )}
          </div>
        </aside>
      </>
    );
  }

  const isTopBanner = placement === 'top_banner' || placement === 'home_top';
  const isSidebar = placement === 'sidebar_banner';

  return (
    <aside
      ref={slotContainerRef}
      aria-label="Sponsored advertisement"
      data-placement={placement}
      data-ad-id={activeAd.id}
      className={
        isSidebar
          ? `w-full overflow-hidden ${className}`
          : `mx-auto ${isTopBanner ? 'my-4' : 'my-7'} max-w-6xl overflow-hidden px-4 sm:px-6 ${className}`
      }
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-opacity duration-200 motion-reduce:transition-none dark:border-[#2e2e2e] dark:bg-[#1a1a1a]">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-1.5 text-[11px] text-slate-500 dark:border-[#2e2e2e] dark:bg-[#242424] dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold uppercase tracking-wider text-orange-600">
              Sponsored
            </span>
            <span>·</span>
            <span className="truncate font-medium">{activeAd.advertiserName}</span>
          </div>
          <div className="flex items-center gap-2">
            {queue.length > 1 && (
              <span className="text-[10px] font-medium tabular-nums text-slate-400">
                1/{queue.length}
              </span>
            )}
            {canDismiss && (
              <AdCloseControl
                adId={activeAd.id}
                delaySeconds={closeDelay}
                visible={Boolean(activeAd)}
                onClose={() => dismissPlacementAd(placement, activeAd.id)}
              />
            )}
          </div>
        </div>

        <a
          href={activeAd.redirectUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => handleAdClick(activeAd.id)}
          className={`group block focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
            isSidebar
              ? ''
              : isTopBanner
                ? 'grid grid-cols-1 items-center sm:grid-cols-[1.45fr_1fr]'
                : 'grid grid-cols-1 items-center md:grid-cols-[1.5fr_1fr]'
          }`}
        >
          <div className="w-full overflow-hidden bg-slate-100 dark:bg-[#141414]">
            <img
              src={activeAd.bannerUrl}
              alt={activeAd.title}
              loading="lazy"
              decoding="async"
              onError={() => reportBrokenPlacementAd(placement, activeAd.id)}
              className={
                isSidebar
                  ? 'h-52 w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]'
                  : isTopBanner
                    ? 'h-32 w-full object-cover sm:h-40 md:h-44 transition-transform duration-300 group-hover:scale-[1.01]'
                    : 'h-48 w-full object-cover sm:h-60 md:h-64 transition-transform duration-300 group-hover:scale-[1.01]'
              }
            />
          </div>

          <div className="flex flex-col justify-between gap-3 p-4 sm:p-5">
            <div>
              <h3 className="line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-orange-600 dark:text-slate-100 sm:text-base">
                {activeAd.title}
              </h3>
              {activeAd.description && (
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                  {activeAd.description}
                </p>
              )}
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors group-hover:bg-orange-600 dark:bg-orange-600">
                <span>{ctaLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        </a>
      </div>
    </aside>
  );
};

export default AdvertisementBanner;
