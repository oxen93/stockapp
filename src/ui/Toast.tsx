import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import styles from './ui.module.css';

interface ToastAction {
  label: string;
  run: () => void;
}

type ShowToast = (message: string, action?: ToastAction) => void;

const DURATION_MS = 6000;
const ToastContext = createContext<ShowToast>(() => undefined);

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; action?: ToastAction }>();
  const show = useCallback<ShowToast>((message, action) => setToast({ id: Date.now(), message, action }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div className={styles.toastArea} role="status">
        {toast && (
          <div className={styles.toast} key={toast.id}>
            <span>{toast.message}</span>
            {toast.action && (
              <button
                onClick={() => {
                  toast.action?.run();
                  setToast(undefined);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
