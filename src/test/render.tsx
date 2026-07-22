import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Role } from '@/domain/permissions';
import { SessionProvider } from '@/state/SessionContext';
import { ToastProvider } from '@/state/ToastContext';

/**
 * Render a component with the providers it needs in real use.
 *
 * `role` is the important knob: the same test can be run as a viewer and as a
 * rights manager to prove the permission gating is real and not decorative.
 */
export function renderApp(
  ui: ReactElement,
  { role = 'rights_manager' as Role, route = '/' } = {},
) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <SessionProvider initialRole={role}>
        <ToastProvider>{ui}</ToastProvider>
      </SessionProvider>
    </MemoryRouter>,
  );
}
