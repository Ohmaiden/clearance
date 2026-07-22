import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES: Record<string, string> = {
  '/': 'Overview',
  '/catalogue': 'Catalogue',
  '/disputes': 'Disputes',
};

/**
 * Tells a screen reader that the page changed.
 *
 * A full page load announces itself. A single page app does not: React swaps
 * the content and says nothing, so someone using a screen reader hears silence
 * and has no idea whether the click worked. This announces the new screen and
 * moves focus to the main region, which is what a browser does natively.
 *
 * The first render is skipped deliberately. Announcing "Overview, page loaded"
 * on arrival would duplicate what the browser already said.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState('');
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    const title = TITLES[pathname] ?? 'Rights operations console';
    document.title = `${title} | Clearance`;
    setMessage(`${title}, page loaded`);

    document.getElementById('main')?.focus();
  }, [pathname]);

  return (
    <p className="sr-only" role="status" aria-live="polite">
      {message}
    </p>
  );
}
