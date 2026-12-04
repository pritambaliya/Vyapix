import React from 'react';

export const FilterDropdown = ({
  label,
  value,
  onChange,
  options = [],
  className = '',
}) => {
  return (
    <label className={`inline-flex items-center gap-2 ${className}`}>
      {label && (
        <span className="shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400">
          {label}
        </span>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 dark:border-[#334155] dark:bg-[#1c2434] dark:text-slate-100"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
};

export default FilterDropdown;
