import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const SCRIPT_LOAD_TIMEOUT_MS = 15000;

let turnstileScriptPromise = null;

/**
 * Load Cloudflare Turnstile's explicit-render API script once cleanly,
 * clearing cached failure state so manual retries attempt a fresh load.
 */
const loadTurnstileScript = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is unavailable'));
  }

  if (window.turnstile && typeof window.turnstile.render === 'function') {
    return Promise.resolve(window.turnstile);
  }

  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[data-vyapix-turnstile="true"]'
    );
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.setAttribute('data-vyapix-turnstile', 'true');

    let settled = false;

    const cleanupFailure = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      script.remove();
      turnstileScriptPromise = null;
      reject(err);
    };

    const resolveReady = () => {
      if (settled) return;
      if (window.turnstile && typeof window.turnstile.render === 'function') {
        settled = true;
        clearTimeout(timeoutId);
        resolve(window.turnstile);
        return;
      }
      cleanupFailure(new Error('Turnstile API failed to initialize'));
    };

    const timeoutId = window.setTimeout(() => {
      cleanupFailure(new Error('Timed out while loading Cloudflare Turnstile'));
    }, SCRIPT_LOAD_TIMEOUT_MS);

    script.onload = () => {
      if (window.turnstile && typeof window.turnstile.ready === 'function') {
        window.turnstile.ready(resolveReady);
      } else {
        resolveReady();
      }
    };

    script.onerror = () => {
      cleanupFailure(new Error('Unable to load Cloudflare Turnstile script'));
    };

    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
};

export const TurnstileWidget = ({
  siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY,
  resetKey = 0,
  onTokenChange,
  onStatusChange,
  error = '',
  disabled = false,
}) => {
  const trimmedSiteKey = typeof siteKey === 'string' ? siteKey.trim() : '';

  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const prevResetKeyRef = useRef(resetKey);
  const callbacksRef = useRef({ onTokenChange, onStatusChange });

  const [status, setStatus] = useState(
    trimmedSiteKey ? 'loading' : 'unconfigured'
  );
  const statusRef = useRef(trimmedSiteKey ? 'loading' : 'unconfigured');
  const [widgetError, setWidgetError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    callbacksRef.current = { onTokenChange, onStatusChange };
  }, [onTokenChange, onStatusChange]);

  const updateStatus = useCallback((nextStatus) => {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
    callbacksRef.current.onStatusChange?.(nextStatus);
  }, []);

  const clearToken = useCallback(() => {
    callbacksRef.current.onTokenChange?.('');
  }, []);

  useEffect(() => {
    if (!trimmedSiteKey) {
      updateStatus('unconfigured');
      clearToken();
      return undefined;
    }

    let cancelled = false;
    const containerEl = containerRef.current;
    updateStatus('loading');
    setWidgetError('');
    clearToken();

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled || !containerEl) return;

        containerEl.innerHTML = '';

        const preferredSize =
          containerEl.clientWidth > 0 &&
          containerEl.clientWidth < 300
            ? 'compact'
            : 'flexible';

        const widgetId = turnstile.render(containerEl, {
          sitekey: trimmedSiteKey,
          theme: 'light',
          size: preferredSize,
          callback: (token) => {
            if (cancelled) return;
            setWidgetError('');
            updateStatus('verified');
            callbacksRef.current.onTokenChange?.(token);
          },
          'expired-callback': () => {
            if (cancelled) return;
            clearToken();
            setWidgetError(
              'Security verification expired. Please complete the check again.'
            );
            updateStatus('expired');
          },
          'timeout-callback': () => {
            if (cancelled) return;
            clearToken();
            setWidgetError(
              'Security verification timed out. Please retry the check.'
            );
            updateStatus('expired');
          },
          'error-callback': (errorCode) => {
            if (cancelled) return;
            clearToken();
            const codeSuffix = errorCode ? ` (code ${errorCode})` : '';
            setWidgetError(
              `Security verification failed${codeSuffix}. Please retry.`
            );
            updateStatus('error');
          },
        });

        widgetIdRef.current = widgetId;
        if (!cancelled && statusRef.current === 'loading') {
          updateStatus('ready');
        }
      })
      .catch(() => {
        if (cancelled) return;
        clearToken();
        setWidgetError(
          'Unable to load security check. Check your internet connection and retry.'
        );
        updateStatus('error');
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore teardown errors if the script was unloaded or DOM was cleared
        }
        widgetIdRef.current = null;
      }
      if (containerEl) {
        containerEl.innerHTML = '';
      }
    };
  }, [trimmedSiteKey, reloadNonce, updateStatus, clearToken]);

  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;

    if (!trimmedSiteKey) return;

    clearToken();
    setWidgetError('');

    if (widgetIdRef.current !== null && window.turnstile?.reset) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        updateStatus('ready');
        return;
      } catch {
        // Fall through to full re-render on reset failure
      }
    }

    setReloadNonce((prev) => prev + 1);
  }, [resetKey, trimmedSiteKey, clearToken, updateStatus]);

  const handleManualRetry = () => {
    if (disabled) return;
    clearToken();
    setWidgetError('');

    if (
      status !== 'error' &&
      widgetIdRef.current !== null &&
      window.turnstile?.reset
    ) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        updateStatus('ready');
        return;
      } catch {
        // Fall back to fresh script/widget reload
      }
    }

    setReloadNonce((prev) => prev + 1);
  };

  const displayError = error || widgetError;

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
          Security Verification
          <span className="text-rose-500">*</span>
        </span>

        {status === 'verified' && (
          <span className="text-[11px] font-medium text-emerald-600">
            Verified
          </span>
        )}

        {status === 'loading' && (
          <span className="flex items-center gap-1 text-[11px] text-slate-500">
            <Loader2 className="h-3 w-3 animate-spin text-orange-500" />
            Loading check...
          </span>
        )}
      </div>

      {status === 'unconfigured' ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Cloudflare Turnstile is not configured. Set{' '}
            <code className="font-mono font-semibold">
              VITE_TURNSTILE_SITE_KEY
            </code>{' '}
            in <code className="font-mono">client/.env</code>.
          </span>
        </div>
      ) : (
        <div
          className={`relative border bg-slate-50/70 p-2 transition-colors ${
            displayError ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
          }`}
        >
          {status === 'error' ? (
            <div className="flex min-h-[65px] flex-wrap items-center justify-between gap-3 bg-white px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-rose-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {widgetError ||
                    'Could not verify browser session. Please retry.'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleManualRetry}
                disabled={disabled}
                className="inline-flex shrink-0 items-center gap-1.5 border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : (
            <div className="relative min-h-[65px] w-full">
              {status === 'loading' && (
                <div
                  aria-busy="true"
                  className="absolute inset-0 z-10 flex min-h-[65px] w-full items-center justify-center gap-2 bg-white px-3 text-xs text-slate-500"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
                  <span>Initializing Cloudflare security verification...</span>
                </div>
              )}

              <div
                ref={containerRef}
                className="min-h-[65px] w-full overflow-x-auto"
              />
            </div>
          )}

          {status === 'expired' && (
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-amber-200 pt-2 text-xs text-amber-700">
              <span>Token expired. Refresh to verify again.</span>
              <button
                type="button"
                onClick={handleManualRetry}
                disabled={disabled}
                className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh Check
              </button>
            </div>
          )}
        </div>
      )}

      {displayError && status !== 'error' && (
        <p className="text-xs font-medium text-rose-500" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
};

export default TurnstileWidget;
