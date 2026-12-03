import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-md',
  zIndexClass = 'z-50',
  footer,
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className={`fixed inset-0 ${zIndexClass} flex items-center justify-center overflow-y-auto p-4 sm:p-6 animate-fade-in`}>
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`relative my-8 w-full ${maxWidth} overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl transition-all dark:border-[#303030] dark:bg-[#1e1e1e]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-[#303030] dark:bg-[#242424]">
          <div className="min-w-0">
            {title && (
              <h3
                id="modal-title"
                className="text-sm font-semibold text-slate-900 sm:text-base dark:text-[#f5f5f5]"
              >
                {title}
              </h3>
            )}

            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#b0b0b0]">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md border border-transparent p-1.5 text-slate-500 transition-colors hover:border-slate-200 hover:bg-slate-200/70 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/40 dark:text-[#9ca3af] dark:hover:border-[#383838] dark:hover:bg-[#2e2e2e] dark:hover:text-[#f5f5f5]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[calc(85vh-8rem)] space-y-4 overflow-y-auto p-5 text-slate-800 dark:text-[#e5e5e5]">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 dark:border-[#303030] dark:bg-[#242424]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;
