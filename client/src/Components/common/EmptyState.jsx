import React from 'react';
import { PackageOpen, ArrowRight } from 'lucide-react';
import Button from './Button';

export const EmptyState = ({
  icon: Icon = PackageOpen,
  title = 'No records found',
  message = 'There are no items to display at this moment.',
  actionText,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center px-5 py-12 sm:px-8 sm:py-16 ${className}`}
    >

      <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-500/25 dark:bg-orange-500/10 dark:text-orange-400">
        <Icon className="h-6 w-6" strokeWidth={1.75} />
      </div>

      <h3 className="mt-4 text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-[#f5f5f5]">
        {title}
      </h3>

      <p className="mt-1.5 max-w-sm text-sm leading-6 text-slate-600 dark:text-[#b0b0b0]">
        {message}
      </p>

      {actionText && onAction && (
        <div className="mt-5">
          <Button
            variant="primary"
            size="sm"
            onClick={onAction}
            icon={ArrowRight}
          >
            {actionText}
          </Button>
        </div>
      )}
    </div>
  );
};

export default EmptyState;
