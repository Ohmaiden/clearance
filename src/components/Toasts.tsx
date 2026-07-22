import { useToasts } from '@/state/ToastContext';

/**
 * Toasts live in a polite live region so they are announced without cutting off
 * whatever the screen reader is already saying.
 */
export function Toasts() {
  const { toasts, dismiss } = useToasts();

  return (
    <div className="toast-region" aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.tone}`}>
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast__close"
            onClick={() => dismiss(toast.id)}
            aria-label={`Dismiss notification: ${toast.message}`}
          >
            &times;
          </button>
        </div>
      ))}
    </div>
  );
}
