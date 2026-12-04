import React, { useEffect, useState } from 'react';
import { Clock, X } from 'lucide-react';

export const AdCloseControl = ({
  adId,
  delaySeconds = 5,
  visible = true,
  onClose,
  size = 'sm',
}) => {
  const safeDelay = Math.min(30, Math.max(0, Number(delaySeconds ?? 5)));
  const [remaining, setRemaining] = useState(safeDelay);

  useEffect(() => {
    setRemaining(safeDelay);
  }, [adId, safeDelay]);

  useEffect(() => {
    if (!visible || remaining <= 0) return undefined;
    const timer = setTimeout(() => {
      setRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [visible, remaining]);

  const isLocked = remaining > 0;
  const isMedium = size === 'md';

  return (
    <button
      type="button"
      disabled={isLocked}
      aria-disabled={isLocked ? 'true' : 'false'}
      onClick={() => {
        if (!isLocked && onClose) onClose();
      }}
      aria-label={isLocked ? `Close available in ${remaining} seconds` : 'Close advertisement'}
      title={isLocked ? `Close available in ${remaining}s` : 'Close advertisement'}
      className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-md border font-semibold transition-colors ${
        isMedium ? 'h-8 px-2.5 text-xs' : 'h-7 min-w-[28px] px-1.5 text-[11px]'
      } ${
        isLocked
          ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-[#333333] dark:bg-[#242424] dark:text-slate-500'
          : 'cursor-pointer border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:border-[#3d3d3d] dark:bg-[#2a2a2a] dark:text-slate-200 dark:hover:bg-[#333333] dark:hover:text-white'
      }`}
    >
      {isLocked ? (
        <>
          <Clock className={isMedium ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
          <span className="tabular-nums">
            {isMedium ? `Close in ${remaining}s` : `${remaining}s`}
          </span>
        </>
      ) : (
        <>
          <X className={isMedium ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
          {isMedium && <span>Close</span>}
        </>
      )}
    </button>
  );
};

export default AdCloseControl;
