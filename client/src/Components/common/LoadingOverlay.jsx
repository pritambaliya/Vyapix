const LoadingOverlay = ({
  loading = false,
  title = 'Signing you in',
  message = 'Please wait while we securely access your account...',
  brand = 'VYAPIX',
}) => {
  if (!loading) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/80 backdrop-blur-sm transition-colors dark:bg-[#121212]/85"
      role="status"
      aria-live="polite"
      aria-label={title}
    >
      <div className="flex flex-col items-center gap-4 px-4">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-4 border-orange-100 dark:border-orange-500/20" />

          <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-orange-500 border-r-orange-500" />

          <div className="h-7 w-7 rounded-full bg-orange-500" />
        </div>

        <div className="text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-[#F5F5F5]">
            {title}
          </p>

          <p className="mt-1 text-sm text-slate-500 dark:text-[#B0B0B0]">
            {message}
          </p>
        </div>

        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600 dark:text-orange-400">
          {brand}
        </span>
      </div>
    </div>
  );
};

export default LoadingOverlay;
