import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  labelId?: string;
}

/**
 * A right hand panel that behaves like a dialog.
 *
 * Three things make it usable without a mouse, and all three are easy to
 * forget: focus moves into the panel on open, Tab is trapped inside it while
 * open, and focus returns to whatever opened it on close. Escape closes.
 */
export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  labelId = 'drawer-title',
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panel) return;

      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} data-testid="drawer-backdrop" />
      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        ref={panelRef}
      >
        <header className="drawer__head">
          <div>
            <h2 className="drawer__title" id={labelId}>
              {title}
            </h2>
            {subtitle ? <div className="page-lede">{subtitle}</div> : null}
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="drawer__body">{children}</div>

        {footer ? <footer className="drawer__foot">{footer}</footer> : null}
      </div>
    </>
  );
}
