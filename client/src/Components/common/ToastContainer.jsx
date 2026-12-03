import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';

import { useToast } from '../../context/ToastContext';

const ToastContainer = () => {
  const { toasts = [], removeToast } = useToast();

  if (!toasts.length) return null;

  const toastStyles = {
    success: {
      icon: CheckCircle2,
      iconColor: 'text-emerald-600',
      border: 'border-emerald-200',
      background: 'bg-white',
      title: 'Success',
      progress: 'bg-emerald-500',
    },

    error: {
      icon: AlertCircle,
      iconColor: 'text-rose-600',
      border: 'border-rose-200',
      background: 'bg-white',
      title: 'Something went wrong',
      progress: 'bg-rose-500',
    },

    warning: {
      icon: AlertTriangle,
      iconColor: 'text-amber-600',
      border: 'border-amber-200',
      background: 'bg-white',
      title: 'Warning',
      progress: 'bg-amber-500',
    },

    info: {
      icon: Info,
      iconColor: 'text-blue-600',
      border: 'border-blue-200',
      background: 'bg-white',
      title: 'Information',
      progress: 'bg-blue-500',
    },
  };

  return (
    <div
      className="
        fixed
        top-4
        left-1/2
        -translate-x-1/2
        z-[9999]
        w-[calc(100%-2rem)]
        max-w-md
        flex
        flex-col
        gap-3
        pointer-events-none
      "
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const type = toastStyles[toast.type]
          ? toast.type
          : 'info';

        const style = toastStyles[type];
        const Icon = style.icon;

        return (
          <div
            key={toast.id}
            role={type === 'error' ? 'alert' : 'status'}
            className={`
              pointer-events-auto
              relative
              overflow-hidden
              flex
              items-center
              gap-3
              px-4
              py-3
              rounded-lg
              border
              ${style.border}
              ${style.background}
              dark:bg-[#1e1e1e]
              shadow-lg
              animate-[toastSlideDown_0.25s_ease-out]
            `}
          >
            <div className="
              w-8 h-8
              rounded-md
              bg-slate-50 dark:bg-[#262626]
              flex
              items-center
              justify-center
              shrink-0
            ">
              <Icon
                className={`w-5 h-5 ${style.iconColor}`}
                strokeWidth={2.2}
              />
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-[#f5f5f5] leading-snug break-words">
                {toast.message || toast.title || style.title}
              </p>
            </div>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="
                shrink-0
                p-1.5
                rounded-md
                text-slate-500
                hover:text-slate-900
                hover:bg-slate-100
                dark:text-[#9ca3af]
                dark:hover:text-[#f5f5f5]
                dark:hover:bg-[#2a2a2a]
                transition-colors
              "
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>

          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;