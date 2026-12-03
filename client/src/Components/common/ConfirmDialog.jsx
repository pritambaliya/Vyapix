import React from 'react';

import {
  AlertTriangle,
  Trash2,
  Info,
  X,
} from 'lucide-react';

import { useToast } from '../../context/ToastContext';

const ConfirmDialog = () => {
  const {
    confirmation,
    confirmAction,
    cancelAction,
  } = useToast();

  if (!confirmation) return null;

  const isDanger = confirmation.type === 'danger';

  const Icon = isDanger ? Trash2 : (
    confirmation.type === 'warning'
      ? AlertTriangle
      : Info
  );

  return (
    <div
      className="
        fixed inset-0 z-[10000]
        flex items-center justify-center
        bg-slate-900/40 backdrop-blur-[2px]
        p-4
      "
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          cancelAction();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="
          w-full max-w-md
          bg-white dark:bg-[#1e1e1e] rounded-lg
          shadow-xl
          border border-slate-200 dark:border-[#303030]
          p-5 sm:p-6
          animate-[toastSlideDown_0.25s_ease-out]
        "
      >
        <div className="flex items-start gap-3">

          <div
            className={`
              w-10 h-10 rounded-md
              flex items-center justify-center shrink-0
              ${
                isDanger
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400'
              }
            `}
          >
            <Icon className="w-5 h-5" />
          </div>

          <div className="flex-1 min-w-0">

            <h2
              id="confirm-title"
              className="text-base font-semibold text-slate-900 dark:text-[#f5f5f5]"
            >
              {confirmation.title}
            </h2>

            <p
              id="confirm-message"
              className="
                mt-1.5 text-sm
                leading-relaxed text-slate-600 dark:text-[#b0b0b0]
              "
            >
              {confirmation.message}
            </p>

          </div>

          <button
            type="button"
            onClick={cancelAction}
            className="
              p-1.5 rounded-md
              text-slate-500
              hover:bg-slate-100
              hover:text-slate-900
              dark:text-[#9ca3af]
              dark:hover:bg-[#2a2a2a]
              dark:hover:text-[#f5f5f5]
            "
            aria-label="Close confirmation"
          >
            <X className="w-4 h-4" />
          </button>

        </div>

        <div className="flex justify-end gap-2 mt-6">

          <button
            type="button"
            onClick={cancelAction}
            className="
              h-9 px-4 rounded-md
              text-[13px] font-semibold
              border border-slate-300 dark:border-[#3a3a3a]
              bg-white dark:bg-[#242424]
              text-slate-700 dark:text-[#f5f5f5]
              hover:bg-slate-50 dark:hover:bg-[#2e2e2e]
              transition-colors
            "
          >
            {confirmation.cancelText}
          </button>

          <button
            type="button"
            onClick={confirmAction}
            className={`
              h-9 px-4 rounded-md
              text-[13px] font-semibold
              text-white transition-colors
              ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-orange-600 hover:bg-orange-700'
              }
            `}
          >
            {confirmation.confirmText}
          </button>

        </div>

      </div>
    </div>
  );
};

export default ConfirmDialog;