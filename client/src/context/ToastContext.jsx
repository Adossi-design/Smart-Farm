import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const STYLES = {
  success: { icon: CheckCircle2, className: 'text-leaf-300' },
  error: { icon: TriangleAlert, className: 'text-clay-300' },
  info: { icon: Info, className: 'text-sun-300' }
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  // `action` is an optional { label, onClick } shown as a button in the toast.
  const show = useCallback(
    (message, type = 'success', action) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, message, type, action }]);
      setTimeout(() => dismiss(id), action ? 6000 : 4000);
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      success: (message, action) => show(message, 'success', action),
      error: (message, action) => show(message, 'error', action),
      info: (message, action) => show(message, 'info', action)
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const { icon: Icon, className } = STYLES[toast.type];
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex w-full max-w-md animate-fade-up items-center gap-3 rounded-2xl bg-leaf-950 px-4 py-3 text-sm text-white shadow-pop"
            >
              <Icon className={`h-5 w-5 shrink-0 ${className}`} aria-hidden />
              <p className="flex-1">{toast.message}</p>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action.onClick();
                    dismiss(toast.id);
                  }}
                  className="shrink-0 rounded-full px-2 py-1 font-semibold text-sun-300 hover:bg-white/10"
                >
                  {toast.action.label}
                </button>
              )}
              <button type="button" onClick={() => dismiss(toast.id)} className="shrink-0 text-white/50 hover:text-white" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
