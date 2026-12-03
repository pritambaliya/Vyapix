import React from 'react';
import { Search, X } from 'lucide-react';

export const SearchInput = ({
  value,
  onChange,
  onClear,
  placeholder = 'Search...',
  className = '',
  ...props
}) => {
  return (
    <div
      className={`relative flex items-center w-full ${className}`}
    >
      
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 dark:text-[#9ca3af]">
        <Search className="h-4 w-4" />
      </div>

      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="
          h-10 w-full rounded-md
          border border-slate-300
          bg-white
          pl-9 pr-9
          text-sm text-slate-900
          placeholder:text-slate-500
          dark:border-[#383838]
          dark:bg-[#242424]
          dark:text-[#f5f5f5]
          dark:placeholder:text-[#9ca3af]
          transition-colors duration-150
          hover:border-slate-400
          dark:hover:border-[#4b4b4b]
          focus:border-orange-500
          focus:outline-none
          focus:ring-2 focus:ring-orange-500/20
        "
        {...props}
      />

      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="
            absolute inset-y-0 right-0 flex items-center justify-center pr-3
            text-slate-500
            transition-colors duration-150
            hover:text-orange-600
            dark:text-[#9ca3af]
          "
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export default SearchInput;
