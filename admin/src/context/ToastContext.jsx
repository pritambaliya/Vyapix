import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const seqRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((type, message, durationMs = 4000) => {
    const id = `toast-${Date.now()}-${++seqRef.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    if (durationMs > 0) {
      setTimeout(() => {
        dismiss(id);
      }, durationMs);
    }
    return id;
  }, [dismiss]);

  const success = useCallback((msg) => pushToast('success', msg), [pushToast]);
  const error = useCallback((msg) => pushToast('error', msg, 5000), [pushToast]);
  const info = useCallback((msg) => pushToast('info', msg), [pushToast]);
  const warning = useCallback((msg) => pushToast('warning', msg, 4500), [pushToast]);

  return (
    <ToastContext.Provider value={{ toasts, dismiss, success, error, info, warning }}>
      {children}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
};
