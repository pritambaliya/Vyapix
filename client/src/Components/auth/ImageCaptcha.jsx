import React from 'react';
import { AlertCircle, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import Input from '../common/Input';

export const ImageCaptcha = ({
  imageDataUrl = '',
  value = '',
  onChange,
  onRefresh,
  loading = false,
  loadError = '',
  error = '',
  disabled = false,
  inputId = 'captchaInput',
}) => {
  const showLoadErrorBanner = Boolean(loadError && !imageDataUrl);
  const inlineError = error || (imageDataUrl ? loadError : '');

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-700"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
          Security Verification
          <span className="text-rose-500">*</span>
        </label>

        <span className="text-[11px] text-slate-400">
          Letters &amp; numbers
        </span>
      </div>

      <div
        className={`flex items-center justify-between gap-2 border bg-slate-50 p-2 ${
          inlineError || showLoadErrorBanner
            ? 'border-rose-300'
            : 'border-slate-200'
        }`}
      >
        <div className="relative flex h-[60px] flex-1 items-center justify-center overflow-hidden border border-slate-200 bg-white px-2">
          {imageDataUrl ? (
            <img
              src={imageDataUrl}
              alt="CAPTCHA verification characters"
              draggable={false}
              className={`h-full max-h-[58px] w-auto max-w-full select-none object-contain transition-opacity duration-150 ${
                loading ? 'opacity-40' : 'opacity-100'
              }`}
            />
          ) : loading ? (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
              <span>Loading CAPTCHA...</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-rose-600">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{loadError || 'Unable to load CAPTCHA image'}</span>
            </div>
          )}

          {loading && imageDataUrl && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center bg-white/60"
            >
              <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={disabled || loading}
          aria-label="Refresh CAPTCHA"
          title="Get a new CAPTCHA"
          className="inline-flex h-[60px] shrink-0 items-center justify-center gap-1.5 border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/35 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin text-orange-600' : ''}`}
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      <Input
        id={inputId}
        name="captchaInput"
        type="text"
        placeholder="Enter the 5-6 characters shown above"
        autoComplete="off"
        spellCheck={false}
        autoCapitalize="characters"
        maxLength={6}
        icon={ShieldCheck}
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        disabled={disabled}
        error={inlineError}
        required
      />
    </div>
  );
};

export default ImageCaptcha;
