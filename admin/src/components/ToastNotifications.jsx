import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';

const STYLE_MAP = {
  success: {
    box: 'border-emerald-200 bg-white text-slate-900 dark:border-emerald-500/30 dark:bg-[#131926] dark:text-slate-100',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  error: {
    box: 'border-rose-200 bg-white text-slate-900 dark:border-rose-500/30 dark:bg-[#131926] dark:text-slate-100',
    icon: AlertCircle,
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
  warning: {
    box: 'border-amber-200 bg-white text-slate-900 dark:border-amber-500/30 dark:bg-[#131926] dark:text-slate-100',
    icon: AlertTriangle,
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  info: {
    box: 'border-sky-200 bg-white text-slate-900 dark:border-sky-500/30 dark:bg-[#131926] dark:text-slate-100',
    icon: Info,
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
};

export const ToastNotifications = () => {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-4 z-[200] flex w-full max-w-sm flex-col gap-2.5"
    >
      {toasts.map((item) => {
        const cfg = STYLE_MAP[item.type] || STYLE_MAP.info;
        const Icon = cfg.icon;
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg ${cfg.box}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
            <p className="flex-1 text-xs font-medium leading-relaxed">{item.message}</p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastNotifications;
