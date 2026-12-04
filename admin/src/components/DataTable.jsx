import React from 'react';
import SkeletonLoader from './SkeletonLoader';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import Pagination from './Pagination';

export const DataTable = ({
  columns = [],
  rows = [],
  rowKey = (row, idx) => row._id || row.id || row.shopId || idx,
  loading = false,
  error = '',
  onRetry,
  emptyTitle = 'No data available',
  emptyDescription = 'Records matching your filters will appear here.',
  emptyAction,
  pagination,
  onPageChange,
}) => {
  if (loading) {
    return <SkeletonLoader variant="table" rows={5} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (!rows || rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs dark:border-[#252f42] dark:bg-[#131926]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#252f42] dark:bg-[#1c2434] dark:text-slate-400">
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3 ${col.headerClassName || ''}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#252f42]">
            {rows.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                className="transition-colors hover:bg-slate-50/70 dark:hover:bg-[#1c2434]/60"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 align-middle text-slate-700 dark:text-slate-200 ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && onPageChange && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
};

export default DataTable;
