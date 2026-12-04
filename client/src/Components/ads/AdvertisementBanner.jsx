import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ExternalLink, X } from 'lucide-react';
import api from '../../services/api';

const PLACEMENT_TO_SLOT_KEY = {
  home_top: 'homeTop',
  top_banner: 'homeTop',
  home_mid: 'homeMid',
  in_content: 'homeMid',
  features_banner: 'featuresInline',
  pricing_banner: 'pricingInline',
  public_footer: 'publicFooter',
  bottom_sticky: 'publicFooter',
};

const EXCLUDED_ROUTE_PREFIXES = [
  '/billing',
  '/checkout',
  '/payment',
  '/accounts',
  '/profile',
  '/activity',
  '/login',
  '/register',
  '/forgot-password',
  '/admin',
];

const sessionTrackedImpressions = new Set();

const isRouteExcludedClient = (pathname = '') => {
  const clean = String(pathname || '').trim().toLowerCase();
  return EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
};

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

const isAdDismissed = (adId) => {
  try {
    return sessionStorage.getItem(`vyapix_ad_dismiss_${adId}`) === '1';
  } catch {
    return false;
  }
};

const markAdDismissed = (adId) => {
  try {
    sessionStorage.setItem(`vyapix_ad_dismiss_${adId}`, '1');
  } catch {
  }
};

export const AdvertisementBanner = ({
  placement = 'bottom_sticky',
  pageGroup = '',
  className = '',
}) => {
  const { pathname } = useLocation();
  const [ads, setAds] = useState([]);
  const [adsense, setAdsense] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [brokenAdIds, setBrokenAdIds] = useState(() => new Set());
  const [dismissedIds, setDismissedIds] = useState(() => new Set());
  const slotContainerRef = useRef(null);
  const trackedRef = useRef(new Set());

  const routeExcluded = isRouteExcludedClient(pathname);

  useEffect(() => {
    if (routeExcluded) {
      setAds([]);
      setAdsense(null);
      setConfig(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    api
      .get('/public/ads', {
        params: {
          placement,
          route: pathname,
          ...(pageGroup ? { pageGroup } : {}),
        },
      })
      .then((res) => {
        if (cancelled || !res?.data?.success) return;
        const payload = res.data.data || {};
        setAds(Array.isArray(payload.ads) ? payload.ads : []);
        setAdsense(payload.adsense || null);
        setConfig(payload.config || null);
      })
      .catch(() => {
        if (!cancelled) {
          setAds([]);
          setAdsense(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placement, pathname, pageGroup, routeExcluded]);

  const eligibleAds = useMemo(
    () =>
      ads.filter(
        (item) =>
          item?.id &&
          item.bannerUrl &&
          item.redirectUrl &&
          !brokenAdIds.has(item.id) &&
          !dismissedIds.has(item.id) &&
          !isAdDismissed(item.id)
      ),
    [ads, brokenAdIds, dismissedIds]
  );

  const activeAd = eligibleAds[0] || null;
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

    const threshold = placement === 'bottom_sticky' ? 0.1 : 0.4;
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

  const slotKey = PLACEMENT_TO_SLOT_KEY[placement];
  const adSenseSlotId = slotKey ? adsense?.slots?.[slotKey] : '';
  const isPublicContentGroup = config?.pageGroup === 'publicPages';
  const showAdSense = Boolean(
    !routeExcluded &&
      isPublicContentGroup &&
      !activeAd &&
      adsense?.enabled &&
      adsense?.publisherId &&
      adSenseSlotId &&
      placement !== 'bottom_sticky'
  );

  useEffect(() => {
    if (!showAdSense) return;
    const scriptId = 'vyapix-adsense-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        adsense.publisherId
      )}`;
      document.head.appendChild(script);
    }
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
    }
  }, [showAdSense, adsense]);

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

  const handleDismiss = (adId) => {
    markAdDismissed(adId);
    setDismissedIds((prev) => new Set(prev).add(adId));
  };

  const handleImageError = (adId) => {
    setBrokenAdIds((prev) => new Set(prev).add(adId));
  };

  if (routeExcluded || (!activeAd && !showAdSense && !loading)) {
    return null;
  }

  if (loading && !activeAd && !showAdSense) {
    return null;
  }

  if (activeAd && placement === 'bottom_sticky') {
    const canDismiss = activeAd.allowDismiss !== false;
    return (
      <>
        <div aria-hidden="true" className="h-24 w-full shrink-0 sm:h-24" />
        <aside
          ref={slotContainerRef}
          aria-label="Sponsored advertisement"
          data-placement="bottom_sticky"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-4"
        >
          <div className="pointer-events-auto mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-2.5 shadow-2xl backdrop-blur-sm transition-all duration-200 dark:border-[#2e2e2e] dark:bg-[#1a1a1a]/95 sm:px-4 sm:py-2.5">
            <a
              href={activeAd.redirectUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => handleAdClick(activeAd.id)}
              className="group flex min-w-0 flex-1 items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <img
                src={activeAd.bannerUrl}
                alt={activeAd.title}
                onError={() => handleImageError(activeAd.id)}
                className="h-12 w-24 shrink-0 rounded-md border border-slate-200 bg-slate-100 object-cover sm:h-14 sm:w-44 md:w-56"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                    Sponsored
                  </span>
                  <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {activeAd.advertiserName}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-900 group-hover:text-orange-600 dark:text-slate-100 sm:text-sm">
                  {activeAd.title}
                </p>
              </div>
              <span className="hidden shrink-0 items-center gap-1 rounded-md bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors group-hover:bg-orange-700 sm:inline-flex">
                Explore
                <ExternalLink className="h-3 w-3" />
              </span>
            </a>

            {canDismiss && (
              <button
                type="button"
                onClick={() => handleDismiss(activeAd.id)}
                aria-label="Close advertisement"
                title="Close advertisement"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#333333] dark:bg-[#242424] dark:text-slate-400 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </aside>
      </>
    );
  }

  if (activeAd) {
    const isTopOrFooter =
      placement === 'top_banner' ||
      placement === 'home_top' ||
      placement === 'public_footer';
    const isSidebar = placement === 'sidebar_banner';

    return (
      <aside
        ref={slotContainerRef}
        aria-label="Sponsored advertisement"
        data-placement={placement}
        className={
          isSidebar
            ? `w-full ${className}`
            : `mx-auto ${isTopOrFooter ? 'my-3' : 'my-6'} max-w-5xl px-4 sm:px-6 ${className}`
        }
      >
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs dark:border-[#2e2e2e] dark:bg-[#1a1a1a]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-1 text-[11px] text-slate-500 dark:border-[#2e2e2e] dark:bg-[#242424] dark:text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Sponsored</span>
            <div className="flex items-center gap-2">
              <span className="truncate">{activeAd.advertiserName}</span>
              {activeAd.allowDismiss !== false && (
                <button
                  type="button"
                  onClick={() => handleDismiss(activeAd.id)}
                  aria-label="Close advertisement"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <a
            href={activeAd.redirectUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => handleAdClick(activeAd.id)}
            className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <img
              src={activeAd.bannerUrl}
              alt={activeAd.title}
              loading="lazy"
              decoding="async"
              onError={() => handleImageError(activeAd.id)}
              className={
                isSidebar
                  ? 'h-48 w-full object-cover'
                  : isTopOrFooter
                    ? 'max-h-28 w-full object-cover sm:max-h-32'
                    : 'max-h-40 w-full object-cover sm:max-h-52'
              }
            />
          </a>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Advertisement"
      data-placement={placement}
      className={`mx-auto my-6 max-w-5xl px-4 sm:px-6 ${className}`}
    >
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={adsense.publisherId}
        data-ad-slot={adSenseSlotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
};

export default AdvertisementBanner;
