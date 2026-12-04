import React, { useCallback, useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import SearchInput from '../components/SearchInput';
import FilterDropdown from '../components/FilterDropdown';
import DateRangePicker from '../components/DateRangePicker';
import DataTable from '../components/DataTable';
import useDebounce from '../hooks/useDebounce';
import adminPlatformService from '../services/adminPlatformService';
import { formatDateTime } from '../utils/formatters';

const ACTION_OPTIONS = [
  { value: '', label: 'All Actions' },
  { value: 'ADMIN_LOGIN', label: 'Admin Login' },
  { value: 'ADMIN_LOGIN_FAILED', label: 'Failed Login' },
  { value: 'ADMIN_LOGOUT', label: 'Admin Logout' },
  { value: 'GLOBAL_AD_CONTROL_UPDATED', label: 'Global Ad Control' },
  { value: 'SHOP_AD_STATUS_UPDATED', label: 'Shop Ad Status' },
  { value: 'BULK_SHOP_AD_STATUS_UPDATED', label: 'Bulk Shop Ads' },
  { value: 'AD_CREATED', label: 'Ad Created' },
  { value: 'AD_UPDATED', label: 'Ad Updated' },
  { value: 'AD_STATUS_TOGGLED', label: 'Ad Status Toggled' },
  { value: 'AD_DELETED', label: 'Ad Deleted' },
  { value: 'ADSENSE_UPDATED', label: 'AdSense Updated' },
  { value: 'SETTINGS_UPDATED', label: 'Settings Updated' },
];

export const ActivityLogsPage = () => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [action, setAction] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminPlatformService.getActivityLogs({
        page,
        limit: 15,
        search: debouncedSearch || undefined,
        action: action || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res?.success) {
        setLogs(res.data?.logs || []);
        setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
      }
    } catch (err) {
      setError(err?.message || 'Unable to load activity logs');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, action, startDate, endDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, action, startDate, endDate]);

  const columns = [
    {
      key: 'createdAt',
      label: 'Timestamp (IST)',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'Event',
      render: (row) => (
        <span
          className={`inline-flex rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
            row.action === 'ADMIN_LOGIN_FAILED' || row.action === 'AD_DELETED'
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
              : 'bg-slate-100 text-slate-700 dark:bg-[#1c2434] dark:text-slate-200'
          }`}
        >
          {row.action}
        </span>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      render: (row) => (
        <div className="max-w-md space-y-1">
          <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
            {row.description}
          </p>
          {(row.previousState || row.newState) && (
            <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {row.previousState ? `Prev: ${JSON.stringify(row.previousState)}` : ''}
              {row.previousState && row.newState ? ' → ' : ''}
              {row.newState ? `New: ${JSON.stringify(row.newState)}` : ''}
            </p>
          )}
          {Array.isArray(row.affectedShopIds) && row.affectedShopIds.length > 0 && (
            <p className="font-mono text-[10px] text-orange-600 dark:text-orange-400">
              Shops ({row.affectedShopIds.length}): {row.affectedShopIds.slice(0, 2).join(', ')}
              {row.affectedShopIds.length > 2 ? ` +${row.affectedShopIds.length - 2} more` : ''}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'adminEmail',
      label: 'Actor',
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.adminEmail || 'System'}
        </span>
      ),
    },
    {
      key: 'ipAddress',
      label: 'Source IP',
      render: (row) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {row.ipAddress || '—'}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Administrative Activity Logs"
        description="Immutable audit trail covering authentication events, advertisement operations, AdSense updates, and setting modifications."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search descriptions or actor..."
          className="w-full sm:w-72"
        />
        <FilterDropdown
          label="Event"
          value={action}
          onChange={setAction}
          options={ACTION_OPTIONS}
        />
        <DateRangePicker
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onReset={() => {
            setStartDate('');
            setEndDate('');
          }}
        />
      </div>

      <DataTable
        columns={columns}
        rows={logs}
        loading={loading}
        error={error}
        onRetry={fetchLogs}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No activity logs recorded"
        emptyDescription="Administrative actions will be logged automatically here."
      />
    </div>
  );
};

export default ActivityLogsPage;
