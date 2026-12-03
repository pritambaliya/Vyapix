import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

import Button from './Button';

export const Pagination = ({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  limit = 10,
  onPageChange,
}) => {
  const safeTotalItems = Math.max(0, Number(totalItems) || 0);
  const safeLimit = Math.max(1, Number(limit) || 10);
  const safeTotalPages = Math.max(
    1,
    Number(totalPages) || 1
  );

  const safeCurrentPage = Math.min(
    Math.max(1, Number(currentPage) || 1),
    safeTotalPages
  );

  if (safeTotalPages <= 1 && safeTotalItems <= safeLimit) {
    return null;
  }

  const start =
    safeTotalItems === 0
      ? 0
      : (safeCurrentPage - 1) * safeLimit + 1;

  const end = Math.min(
    safeCurrentPage * safeLimit,
    safeTotalItems
  );

  const handlePageChange = (page) => {
    if (typeof onPageChange !== 'function') return;

    if (page < 1 || page > safeTotalPages) return;

    if (page === safeCurrentPage) return;

    onPageChange(page);
  };

  const buttonClass =
    'inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white text-slate-700 transition-colors duration-150 hover:border-orange-400 hover:bg-orange-50 hover:text-orange-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4] dark:hover:border-orange-500/60 dark:hover:bg-orange-500/15 dark:hover:text-orange-400 dark:disabled:border-[#2a2a2a] dark:disabled:bg-[#1a1a1a] dark:disabled:text-[#555555]';

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#303030]">

<div className="tabular-nums text-center text-xs text-slate-600 sm:text-left dark:text-[#b0b0b0]">
        Showing{' '}
        <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
          {start}
        </span>
        {' '}to{' '}
        <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
          {end}
        </span>
        {' '}of{' '}
        <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
          {safeTotalItems}
        </span>
        {' '}results
      </div>

<div className="flex flex-wrap items-center justify-center gap-1.5 tabular-nums">

<button
          type="button"
          onClick={() => handlePageChange(1)}
          disabled={safeCurrentPage <= 1}
          aria-label="Go to first page"
          title="First page"
          className={`${buttonClass} h-8 w-8`}
        >
          <ChevronsLeft className="h-4 w-4" />
        </button>

<button
          type="button"
          onClick={() =>
            handlePageChange(safeCurrentPage - 1)
          }
          disabled={safeCurrentPage <= 1}
          aria-label="Go to previous page"
          className={`${buttonClass} h-8 px-2.5 text-xs font-semibold`}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">
            Previous
          </span>
        </button>

<div
          className="flex h-8 items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-3 text-xs dark:border-orange-500/30 dark:bg-orange-500/15"
          aria-current="page"
          aria-label={`Page ${safeCurrentPage} of ${safeTotalPages}`}
        >
          <span className="text-slate-600 dark:text-[#b0b0b0]">
            Page
          </span>

          <span className="font-semibold text-orange-600 dark:text-orange-400">
            {safeCurrentPage}
          </span>

          <span className="text-slate-500 dark:text-[#9ca3af]">
            of
          </span>

          <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
            {safeTotalPages}
          </span>
        </div>

<button
          type="button"
          onClick={() =>
            handlePageChange(safeCurrentPage + 1)
          }
          disabled={safeCurrentPage >= safeTotalPages}
          aria-label="Go to next page"
          className={`${buttonClass} h-8 px-2.5 text-xs font-semibold`}
        >
          <span className="hidden sm:inline">
            Next
          </span>
          <ChevronRight className="h-4 w-4" />
        </button>

<button
          type="button"
          onClick={() =>
            handlePageChange(safeTotalPages)
          }
          disabled={safeCurrentPage >= safeTotalPages}
          aria-label="Go to last page"
          title="Last page"
          className={`${buttonClass} h-8 w-8`}
        >
          <ChevronsRight className="h-4 w-4" />
        </button>

      </div>
    </div>
  );
};

export default Pagination;
