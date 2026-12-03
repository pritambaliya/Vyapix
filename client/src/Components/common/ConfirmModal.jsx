import React from 'react';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';

export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  loading = false,
  zIndexClass = 'z-50',
}) => {
  const icons = {
    danger: (
      <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
    ),
    warning: (
      <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
    ),
    info: (
      <Info className="h-5 w-5 shrink-0 text-blue-600" />
    ),
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="max-w-md"
      zIndexClass={zIndexClass}
      footer={
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>

          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 dark:border-[#303030] dark:bg-[#242424]">
        {icons[variant] || icons.danger}

        <p className="text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-[#d4d4d4]">
          {message}
        </p>
      </div>
    </Modal>
  );
};

export default ConfirmModal;
