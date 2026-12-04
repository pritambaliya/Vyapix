import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../services/api';

const STORAGE_PREFIX = 'vyapix_banner_queue_';
const CHANNEL_NAME = 'vyapix_ad_delivery_sync';
const REFRESH_INTERVAL_MS = 30000;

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

const readPersistedState = (placement) => {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${placement}`);
    if (!raw) return { cooldownUntil: 0, queueOrder: [] };
    const parsed = JSON.parse(raw);
    return {
      cooldownUntil: Number(parsed?.cooldownUntil || 0),
      queueOrder: Array.isArray(parsed?.queueOrder) ? parsed.queueOrder.map(String) : [],
    };
  } catch {
    return { cooldownUntil: 0, queueOrder: [] };
  }
};

const writePersistedState = (placement, cooldownUntil, queueOrder) => {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${placement}`,
      JSON.stringify({
        cooldownUntil: Number(cooldownUntil || 0),
        queueOrder: Array.isArray(queueOrder) ? queueOrder.map(String) : [],
      })
    );
  } catch {
  }
};

const buildOrderedQueue = (fetchedAds, previousOrder = []) => {
  const validMap = new Map();
  for (const ad of fetchedAds) {
    if (ad?.id && ad.adType !== 'fullscreen' && ad.bannerUrl && ad.redirectUrl) {
      if (!validMap.has(ad.id)) {
        validMap.set(ad.id, ad);
      }
    }
  }

  const ordered = [];
  const seen = new Set();

  for (const id of previousOrder) {
    if (validMap.has(id) && !seen.has(id)) {
      ordered.push(validMap.get(id));
      seen.add(id);
    }
  }

  for (const [id, ad] of validMap.entries()) {
    if (!seen.has(id)) {
      ordered.push(ad);
      seen.add(id);
    }
  }

  return ordered;
};

const AdDeliveryContext = createContext(null);

export const AdDeliveryProvider = ({ children }) => {
  const { pathname } = useLocation();
  const routeExcluded = isRouteExcludedClient(pathname);

  const [slots, setSlots] = useState({});
  const slotsRef = useRef({});
  const registeredPlacementsRef = useRef(new Map());
  const deliveryConfigRef = useRef({
    bannerRotationIntervalSeconds: 15,
    bannerCloseCooldownSeconds: 120,
    bannerAutoRotationEnabled: true,
    bannerCloseButtonEnabled: true,
    bannerCloseDelaySeconds: 5,
  });
  const tabIdRef = useRef(`tab_${Math.random().toString(36).slice(2)}_${Date.now()}`);
  const channelRef = useRef(null);
  const lastActiveTickRef = useRef(
    typeof document !== 'undefined' && document.visibilityState === 'visible' ? Date.now() : 0
  );

  const commitSlots = useCallback((nextSlots) => {
    slotsRef.current = nextSlots;
    setSlots(nextSlots);
  }, []);

  const broadcastSync = useCallback((type, placement, payload = {}) => {
    try {
      if (channelRef.current) {
        channelRef.current.postMessage({
          type,
          placement,
          payload,
          tabId: tabIdRef.current,
        });
      }
    } catch {
    }
  }, []);

  const fetchPlacementQueue = useCallback(
    async (placement, pageGroup = '', markRedisplayIfSingle = false) => {
      if (!placement || isRouteExcludedClient(pathname)) {
        const next = { ...slotsRef.current };
        delete next[placement];
        commitSlots(next);
        return;
      }

      try {
        const res = await api.get('/public/ads', {
          params: {
            placement,
            adType: 'banner',
            route: pathname,
            ...(pageGroup ? { pageGroup } : {}),
          },
        });

        if (!res?.data?.success) return;
        const payload = res.data.data || {};
        if (payload.config?.deliveryConfig) {
          deliveryConfigRef.current = {
            ...deliveryConfigRef.current,
            ...payload.config.deliveryConfig,
          };
        }

        const fetchedAds = Array.isArray(payload.ads) ? payload.ads : [];
        const existingSlot = slotsRef.current[placement];
        const persisted = readPersistedState(placement);

        const prevOrder =
          existingSlot?.queue?.length > 0
            ? existingSlot.queue.map((a) => a.id)
            : persisted.queueOrder;

        const orderedQueue = buildOrderedQueue(fetchedAds, prevOrder);
        const now = Date.now();
        const cooldownUntil = Math.max(
          Number(existingSlot?.cooldownUntil || 0),
          Number(persisted.cooldownUntil || 0)
        );
        const activeCooldownUntil = cooldownUntil > now ? cooldownUntil : 0;

        if (markRedisplayIfSingle && orderedQueue.length === 1 && activeCooldownUntil === 0) {
          api.post(`/public/ads/${orderedQueue[0].id}/redisplay`).catch(() => {});
        }

        writePersistedState(
          placement,
          activeCooldownUntil,
          orderedQueue.map((a) => a.id)
        );

        commitSlots({
          ...slotsRef.current,
          [placement]: {
            queue: orderedQueue,
            cooldownUntil: activeCooldownUntil,
            elapsedMs: existingSlot?.elapsedMs || 0,
            loading: false,
            fadeState: true,
            deliveryConfig: deliveryConfigRef.current,
          },
        });
      } catch {
        const existing = slotsRef.current[placement];
        if (existing) {
          commitSlots({
            ...slotsRef.current,
            [placement]: { ...existing, loading: false },
          });
        }
      }
    },
    [pathname, commitSlots]
  );

  const registerPlacement = useCallback(
    (placement, pageGroup = '') => {
      if (!placement) return;
      const count = registeredPlacementsRef.current.get(placement)?.count || 0;
      registeredPlacementsRef.current.set(placement, { count: count + 1, pageGroup });
      if (count === 0) {
        fetchPlacementQueue(placement, pageGroup);
      }
    },
    [fetchPlacementQueue]
  );

  const unregisterPlacement = useCallback((placement) => {
    const entry = registeredPlacementsRef.current.get(placement);
    if (!entry) return;
    if (entry.count <= 1) {
      registeredPlacementsRef.current.delete(placement);
    } else {
      registeredPlacementsRef.current.set(placement, { ...entry, count: entry.count - 1 });
    }
  }, []);

  useEffect(() => {
    if (routeExcluded) {
      commitSlots({});
      return;
    }
    for (const [placement, info] of registeredPlacementsRef.current.entries()) {
      fetchPlacementQueue(placement, info.pageGroup);
    }
  }, [pathname, routeExcluded, fetchPlacementQueue, commitSlots]);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        const msg = event?.data;
        if (!msg || msg.tabId === tabIdRef.current || !msg.placement) return;
        if (msg.type === 'BANNER_CLOSED') {
          const slot = slotsRef.current[msg.placement];
          if (!slot) return;
          const nextQueue = msg.payload?.queueOrder
            ? buildOrderedQueue(slot.queue, msg.payload.queueOrder)
            : slot.queue;
          commitSlots({
            ...slotsRef.current,
            [msg.placement]: {
              ...slot,
              queue: nextQueue,
              cooldownUntil: Number(msg.payload?.cooldownUntil || 0),
              elapsedMs: 0,
            },
          });
        }
      };
    }

    const handleStorage = (event) => {
      if (!event.key || !event.key.startsWith(STORAGE_PREFIX) || !event.newValue) return;
      const placement = event.key.slice(STORAGE_PREFIX.length);
      const slot = slotsRef.current[placement];
      if (!slot) return;
      try {
        const parsed = JSON.parse(event.newValue);
        const nextQueue = Array.isArray(parsed?.queueOrder)
          ? buildOrderedQueue(slot.queue, parsed.queueOrder)
          : slot.queue;
        commitSlots({
          ...slotsRef.current,
          [placement]: {
            ...slot,
            queue: nextQueue,
            cooldownUntil: Number(parsed?.cooldownUntil || 0),
            elapsedMs: 0,
          },
        });
      } catch {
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
  }, [commitSlots]);

  useEffect(() => {
    if (routeExcluded) return undefined;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastActiveTickRef.current = Date.now();
      } else {
        lastActiveTickRef.current = 0;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    const tickInterval = setInterval(() => {
      const now = Date.now();
      const isVisible = document.visibilityState === 'visible';
      const deltaMs =
        isVisible && lastActiveTickRef.current > 0 ? Math.max(0, now - lastActiveTickRef.current) : 0;
      lastActiveTickRef.current = isVisible ? now : 0;

      const cfg = deliveryConfigRef.current;
      const rotationMs = Math.max(5, Number(cfg.bannerRotationIntervalSeconds || 15)) * 1000;
      const autoRotate = cfg.bannerAutoRotationEnabled !== false;

      let changed = false;
      const nextSlots = { ...slotsRef.current };
      const placementsToRefresh = [];

      for (const [placement, slot] of Object.entries(nextSlots)) {
        if (!slot) continue;

        if (slot.cooldownUntil > 0 && now >= slot.cooldownUntil) {
          const singleAd = slot.queue.length === 1;
          nextSlots[placement] = {
            ...slot,
            cooldownUntil: 0,
            elapsedMs: 0,
            fadeState: true,
          };
          writePersistedState(
            placement,
            0,
            slot.queue.map((a) => a.id)
          );
          changed = true;
          const reg = registeredPlacementsRef.current.get(placement);
          placementsToRefresh.push({
            placement,
            pageGroup: reg?.pageGroup || '',
            singleAd,
          });
          continue;
        }

        if (slot.cooldownUntil > 0) {
          continue;
        }

        if (autoRotate && slot.queue.length > 1 && isVisible && deltaMs > 0) {
          const nextElapsed = (slot.elapsedMs || 0) + deltaMs;
          if (nextElapsed >= rotationMs) {
            const [head, ...rest] = slot.queue;
            const rotatedQueue = head ? [...rest, head] : slot.queue;
            writePersistedState(
              placement,
              0,
              rotatedQueue.map((a) => a.id)
            );
            nextSlots[placement] = {
              ...slot,
              queue: rotatedQueue,
              elapsedMs: 0,
              fadeState: true,
            };
            changed = true;
          } else {
            nextSlots[placement] = {
              ...slot,
              elapsedMs: nextElapsed,
            };
            changed = true;
          }
        }
      }

      if (changed) {
        commitSlots(nextSlots);
      }

      for (const item of placementsToRefresh) {
        fetchPlacementQueue(item.placement, item.pageGroup, item.singleAd);
      }
    }, 500);

    const refreshInterval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      for (const [placement, info] of registeredPlacementsRef.current.entries()) {
        fetchPlacementQueue(placement, info.pageGroup);
      }
    }, REFRESH_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(tickInterval);
      clearInterval(refreshInterval);
    };
  }, [routeExcluded, commitSlots, fetchPlacementQueue]);

  const dismissPlacementAd = useCallback(
    (placement, adId) => {
      const slot = slotsRef.current[placement];
      if (!slot) return;

      const cooldownSeconds = Math.max(
        10,
        Number(deliveryConfigRef.current.bannerCloseCooldownSeconds || 120)
      );
      const cooldownUntil = Date.now() + cooldownSeconds * 1000;

      const dismissedItem = slot.queue.find((a) => a.id === adId);
      const remaining = slot.queue.filter((a) => a.id !== adId);
      const nextQueue = dismissedItem ? [...remaining, dismissedItem] : slot.queue;
      const queueOrder = nextQueue.map((a) => a.id);

      writePersistedState(placement, cooldownUntil, queueOrder);
      broadcastSync('BANNER_CLOSED', placement, { cooldownUntil, queueOrder });

      commitSlots({
        ...slotsRef.current,
        [placement]: {
          ...slot,
          queue: nextQueue,
          cooldownUntil,
          elapsedMs: 0,
        },
      });

      if (adId) {
        api.post(`/public/ads/${adId}/close`).catch(() => {});
      }
    },
    [commitSlots, broadcastSync]
  );

  const reportBrokenPlacementAd = useCallback(
    (placement, adId) => {
      const slot = slotsRef.current[placement];
      if (!slot) return;
      const nextQueue = slot.queue.filter((a) => a.id !== adId);
      writePersistedState(
        placement,
        slot.cooldownUntil,
        nextQueue.map((a) => a.id)
      );
      commitSlots({
        ...slotsRef.current,
        [placement]: {
          ...slot,
          queue: nextQueue,
          elapsedMs: 0,
        },
      });
    },
    [commitSlots]
  );

  return (
    <AdDeliveryContext.Provider
      value={{
        slots,
        routeExcluded,
        registerPlacement,
        unregisterPlacement,
        dismissPlacementAd,
        reportBrokenPlacementAd,
      }}
    >
      {children}
    </AdDeliveryContext.Provider>
  );
};

export const useAdDelivery = () => {
  const ctx = useContext(AdDeliveryContext);
  if (!ctx) {
    throw new Error('useAdDelivery must be used within AdDeliveryProvider');
  }
  return ctx;
};
