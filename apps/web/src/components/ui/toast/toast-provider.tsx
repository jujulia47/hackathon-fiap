'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { ToastView, type ToastAction, type ToastVariant } from './toast-view';

export interface ToastOptions {
  /** success or info. Errors never go to a toast: use an AlertBanner or the ErrorSummary. */
  variant?: ToastVariant;
  message: string;
  /** One short action, such as Desfazer. */
  action?: ToastAction;
  /** Milliseconds; defaults to TOAST_DURATION (6s). */
  duration?: number;
}

interface ToastEntry extends Required<Pick<ToastOptions, 'variant' | 'message'>> {
  id: number;
  action?: ToastAction;
  duration?: number;
}

interface ToastContextValue {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Shows notices from anywhere under the provider. */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast needs a <ToastProvider> above it.');
  return context;
}

/**
 * Holds the notices and their live region (role="status", polite), which exists from the start so
 * screen readers announce what is added. There is no assertive region: errors are not toasts.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(({ variant = 'info', message, action, duration }: ToastOptions) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, variant, message, action, duration }]);
    return id;
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  const render = (list: ToastEntry[]) =>
    list.map((toast) => (
      <ToastView
        key={toast.id}
        variant={toast.variant}
        message={toast.message}
        action={toast.action}
        duration={toast.duration}
        onDismiss={() => dismiss(toast.id)}
      />
    ));

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Bottom of the screen, above the content. Only the notices take clicks; empty regions take no room. */}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2">
        <div role="status" aria-live="polite" className="flex w-full flex-col items-end gap-2">
          {render(toasts)}
        </div>
      </div>
    </ToastContext.Provider>
  );
}
