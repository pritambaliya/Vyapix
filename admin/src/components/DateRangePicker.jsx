import React from 'react';
import { Calendar } from 'lucide-react';

export const DateRangePicker = ({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onReset,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 dark:border-[#334155] dark:bg-[#1c2434]">
        <Calendar className="h-3.5 w-3.5 text-slate-400" />
        <input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
          className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none dark:text-slate-100"
        />
        <span className="text-xs text-slate-400">to</span>
        <input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(e) => onEndDateChange(e.target.value)}
          className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none dark:text-slate-100"
        />
      </div>
      {onReset && (startDate || endDate) && (
        <button
          type="button"
          onClick={onReset}
          className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-300 dark:hover:bg-[#252f42]"
        >
          Reset
        </button>
      )}
    </div>
  );
};

export default DateRangePicker;
