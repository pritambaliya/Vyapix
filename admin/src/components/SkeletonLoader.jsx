import React from 'react';

export const SkeletonLoader = ({ variant = 'table', rows = 5, cards = 4 }) => {
  if (variant === 'stats') {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-lg border border-slate-200 bg-white p-4 dark:border-[#252f42] dark:bg-[#131926]"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-7 w-16 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-3 h-3 w-28 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className="animate-pulse rounded-lg border border-slate-200 bg-white p-6 dark:border-[#252f42] dark:bg-[#131926]">
        <div className="h-4 w-40 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mt-4 h-48 w-full rounded bg-slate-100 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#252f42] dark:bg-[#131926]">
      <div className="divide-y divide-slate-100 dark:divide-[#252f42]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex animate-pulse items-center gap-4 px-4 py-3.5">
            <div className="h-9 w-14 shrink-0 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-3 w-1/4 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
            <div className="h-6 w-20 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default SkeletonLoader;
