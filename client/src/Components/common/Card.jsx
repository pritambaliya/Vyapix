import React from 'react';

export const Card = ({
  children,
  title,
  subtitle,
  icon: Icon,
  headerAction,
  footer,
  className = '',
  bodyClassName = '',
  noPadding = false,
}) => {
  const hasHeader = title || subtitle || Icon || headerAction;

  return (
    <div
      className={`overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#303030] dark:bg-[#1e1e1e] ${className}`}
    >
      {hasHeader && (
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-5 dark:border-[#303030] dark:bg-[#242424]">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 dark:border-[#383838] dark:bg-[#1e1e1e] dark:text-[#d4d4d4]">
                <Icon className="h-4 w-4" />
              </div>
            )}

            <div className="min-w-0">
              {title && (
                <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-[#f5f5f5]">
                  {title}
                </h3>
              )}

              {subtitle && (
                <p className="mt-0.5 truncate text-xs font-medium text-slate-600 dark:text-[#b0b0b0]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {headerAction && (
            <div className="flex shrink-0 items-center gap-2">
              {headerAction}
            </div>
          )}
        </div>
      )}

      <div className={`${noPadding ? '' : 'p-4 sm:p-5'} ${bodyClassName}`}>
        {children}
      </div>

      {footer && (
        <div className="border-t border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5 dark:border-[#303030] dark:bg-[#242424]">
          {footer}
        </div>
      )}
    </div>
  );
};

export default Card;
