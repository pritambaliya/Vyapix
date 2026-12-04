import React from 'react';

export const AdminLogo = ({ collapsed = false, darkText = false }) => {
  return (
    <div className="inline-flex select-none items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center">
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-full w-full">
          <rect x="1" y="1" width="42" height="42" rx="11" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
          <path d="M10 12L19.8 31C20.5 32.4 22.5 32.4 23.2 31L34 12" stroke="#F97316" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 27C17 31.5 23 33 31.5 23" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" />
          <circle cx="20.5" cy="22" r="2" fill="#FB923C" />
        </svg>
      </div>

      {!collapsed && (
        <div className="flex items-center gap-2">
          <span
            className={`text-lg font-bold tracking-tight ${
              darkText ? 'text-slate-900 dark:text-white' : 'text-white'
            }`}
          >
            <span className="text-orange-500">V</span>yapi
            <span className="text-orange-500">x</span>
          </span>
          <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-400 ring-1 ring-orange-500/30">
            Admin
          </span>
        </div>
      )}
    </div>
  );
};

export default AdminLogo;
