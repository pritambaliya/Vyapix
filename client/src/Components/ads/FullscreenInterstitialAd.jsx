import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import api from '../../services/api';
import AdCloseControl from './AdCloseControl';

const LAST_SHOWN_KEY = 'vyapix_fs_ad_last_shown_at';
const ROUND_ROBIN_KEY = 'vyapix_fs_ad_rr_index';
const ACTIVE_CLAIM_KEY = 'vyapix_fs_ad_active_claim';
const COOKIE_CONSENT_KEY = 'vyapix_cookie_consent_v1';
const CHANNEL_NAME = 'vyapix_fs_ad_sync';

const hasCookieConsent = () => {
  try {
    return Boolean(localStorage.getItem(COOKIE_CONSENT_KEY));
  } catch {
    return true;
  }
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

const isRouteExcludedClient = (pathname = '') => {
  const clean = String(pathname || '').trim().toLowerCase();
  return EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
};

const readStorageNumber = (key, fallback = 0) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const writeStorageValue = (key, value) => {
  try {
    localStorage.setItem(key, String(value));
  } catch {
  }
};

export const FullscreenInterstitialAd = () => {
  const { pathname } = useLocation();
  const [consentReady, setConsentReady] = useState(() => hasCookieConsent());
  const [activeAd, setActiveAd] = useState(null);
  const [imageReady, setImageReady] = useState(false);
  const [canCloseByKey, setCanCloseByKey] = useState(false);

  const trackedAdRef = useRef(new Set());
  const tabIdRef = useRef(`tab_${Math.random().toString(36).slice(2)}_${Date.now()}`);
  const channelRef = useRef(null);

  const routeExcluded = isRouteExcludedClient(pathname);

  const broadcastSync = useCallback((type, timestamp) => {
    try {
      if (channelRef.current) {
        channelRef.current.postMessage({
          type,
          timestamp,
          tabId: tabIdRef.current,
        });
      }
    } catch {
    }
  }, []);

  const dismissOverlay = useCallback(
    (recordCooldown = true) => {
      if (recordCooldown) {
        const now = Date.now();
        writeStorageValue(LAST_SHOWN_KEY, now);
        writeStorageValue(ACTIVE_CLAIM_KEY, '');
        broadcastSync('FS_AD_DISMISSED', now);
      }
      setActiveAd(null);
      setImageReady(false);
      setCanCloseByKey(false);
    },
    [broadcastSync]
  );

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        const msg = event?.data;
        if (!msg || msg.tabId === tabIdRef.current) return;
        if (msg.type === 'FS_AD_CLAIMED' || msg.type === 'FS_AD_DISMISSED') {
          setActiveAd(null);
          setImageReady(false);
          setCanCloseByKey(false);
        }
      };
    }

    const handleStorage = (event) => {
      if (event.key === LAST_SHOWN_KEY && event.newValue) {
        setActiveAd((current) => {
          if (!current) return null;
          const activeClaimRaw = localStorage.getItem(ACTIVE_CLAIM_KEY) || '';
          if (!activeClaimRaw.startsWith(`${tabIdRef.current}:`)) {
            return null;
          }
          return current;
        });
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (consentReady) return undefined;
    const syncConsent = () => {
      if (hasCookieConsent()) {
        setConsentReady(true);
      }
    };
    window.addEventListener('vyapix:cookie-consent-saved', syncConsent);
    window.addEventListener('storage', syncConsent);
    return () => {
      window.removeEventListener('vyapix:cookie-consent-saved', syncConsent);
      window.removeEventListener('storage', syncConsent);
    };
  }, [consentReady]);

  useEffect(() => {
    if (!consentReady) return undefined;
    if (routeExcluded) {
      setActiveAd(null);
      setImageReady(false);
      setCanCloseByKey(false);
      return undefined;
    }

    let cancelled = false;

    api
      .get('/public/ads', {
        params: {
          adType: 'fullscreen',
          placement: 'fullscreen_interstitial',
          route: pathname,
        },
      })
      .then((res) => {
        if (cancelled || !res?.data?.success) return;
        const candidates = Array.isArray(res.data.data?.ads)
          ? res.data.data.ads.filter(
              (a) => a?.id && a.adType === 'fullscreen' && a.bannerUrl && a.redirectUrl
            )
          : [];

        if (candidates.length === 0) {
          setActiveAd(null);
          return;
        }

        const rrIndex = Math.max(0, Math.floor(readStorageNumber(ROUND_ROBIN_KEY, 0)));
        const selected = candidates[rrIndex % candidates.length];
        const cooldownMs = Math.max(1, Number(selected.fullscreenCooldownMinutes ?? 60)) * 60 * 1000;
        const now = Date.now();
        const lastShown = readStorageNumber(LAST_SHOWN_KEY, 0);

        if (lastShown > 0 && now - lastShown < cooldownMs) {
          return;
        }

        const currentClaim = (() => {
          try {
            return localStorage.getItem(ACTIVE_CLAIM_KEY) || '';
          } catch {
            return '';
          }
        })();

        if (currentClaim) {
          const [claimTab, claimTsRaw] = currentClaim.split(':');
          const claimTs = Number(claimTsRaw || 0);
          if (claimTab !== tabIdRef.current && now - claimTs < 15000) {
            return;
          }
        }

        writeStorageValue(ACTIVE_CLAIM_KEY, `${tabIdRef.current}:${now}`);
        writeStorageValue(LAST_SHOWN_KEY, now);
        writeStorageValue(ROUND_ROBIN_KEY, (rrIndex + 1) % candidates.length);
        broadcastSync('FS_AD_CLAIMED', now);

        setImageReady(false);
        setCanCloseByKey(false);
        setActiveAd(selected);
      })
      .catch(() => {
      });

    return () => {
      cancelled = true;
    };
  }, [consentReady, pathname, routeExcluded, broadcastSync]);

  useEffect(() => {
    if (!activeAd) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const delayMs = Math.min(30, Math.max(0, Number(activeAd.closeDelaySeconds ?? 5))) * 1000;
    const unlockTimer = setTimeout(() => {
      setCanCloseByKey(true);
    }, delayMs);

    return () => {
      clearTimeout(unlockTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeAd]);

  useEffect(() => {
    if (!activeAd || !canCloseByKey) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && activeAd.allowDismiss !== false) {
        dismissOverlay(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAd, canCloseByKey, dismissOverlay]);

  useEffect(() => {
    if (!activeAd?.id || !imageReady) return;
    if (trackedAdRef.current.has(activeAd.id)) return;
    trackedAdRef.current.add(activeAd.id);
    api.post(`/public/ads/${activeAd.id}/impression`).catch(() => {});
  }, [activeAd, imageReady]);

  const handleClick = (adId) => {
    const baseUrl = String(api.defaults.baseURL || '/api').replace(/\/$/, '');
    try {
      fetch(`${baseUrl}/public/ads/${adId}/click`, {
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

  const closeDelay = Math.min(30, Math.max(0, Number(activeAd.closeDelaySeconds ?? 5)));
  const ctaLabel = activeAd.ctaText || 'Learn More';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sponsored full-screen advertisement"
      data-placement="fullscreen_interstitial"
      data-ad-id={activeAd.id}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs transition-opacity duration-200 motion-reduce:transition-none sm:p-6"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2e2e2e] dark:bg-[#1a1a1a]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-[#2e2e2e] dark:bg-[#242424] sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
              Sponsored
            </span>
            <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
              {activeAd.advertiserName}
            </span>
          </div>

          {activeAd.allowDismiss !== false && (
            <AdCloseControl
              adId={activeAd.id}
              delaySeconds={closeDelay}
              visible={Boolean(activeAd)}
              size="md"
              onClose={() => dismissOverlay(true)}
            />
          )}
        </div>

        <a
          href={activeAd.redirectUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => handleClick(activeAd.id)}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <div className="flex max-h-[48vh] w-full items-center justify-center overflow-hidden bg-slate-100 dark:bg-[#121212]">
            <img
              src={activeAd.bannerUrl}
              alt={activeAd.title}
              onLoad={() => setImageReady(true)}
              onError={() => dismissOverlay(false)}
              className="max-h-[48vh] w-full object-contain"
            />
          </div>

          <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="min-w-0 flex-1">
              {activeAd.title && (
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-xl">
                  {activeAd.title}
                </h2>
              )}
              {activeAd.description && (
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {activeAd.description}
                </p>
              )}
            </div>

            <span className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700">
              <span>{ctaLabel}</span>
              <ExternalLink className="h-4 w-4" />
            </span>
          </div>
        </a>
      </div>
    </div>
  );
};

export default FullscreenInterstitialAd;
