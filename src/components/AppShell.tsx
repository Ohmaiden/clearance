import { NavLink, Outlet } from 'react-router-dom';
import { ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/domain/permissions';
import type { Role } from '@/domain/permissions';
import { useSession } from '@/state/SessionContext';
import { Toasts } from './Toasts';
import { RouteAnnouncer } from './RouteAnnouncer';
import { initials } from '@/lib';
import { DATASET_SIZE } from '@/data/generate';

const NAV = [
  { to: '/', label: 'Overview', end: true, hint: 'Live' },
  { to: '/catalogue', label: 'Catalogue', end: false, hint: DATASET_SIZE.toLocaleString('en-GB') },
  { to: '/disputes', label: 'Disputes', end: false, hint: 'Queue' },
];

export function AppShell() {
  const { role, setRole, operator, unstableNetwork, setUnstableNetwork } = useSession();

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <div className="shell__brand">
        <span className="shell__mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className="shell__wordmark">Clearance</span>
      </div>

      <header className="shell__header">
        <p className="eyebrow">Rights operations console</p>

        <div className="header-controls">
          <label className="checkbox" htmlFor="unstable-network">
            <input
              id="unstable-network"
              type="checkbox"
              checked={unstableNetwork}
              onChange={(event) => setUnstableNetwork(event.target.checked)}
            />
            Simulate a flaky connection
          </label>

          <div className="role-picker">
            <label className="field__label" htmlFor="role-select">
              Acting as
            </label>
            <select
              id="role-select"
              className="select"
              style={{ width: 'auto' }}
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              aria-describedby="role-description"
            >
              {ROLES.map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value]}
                </option>
              ))}
            </select>
            <span className="sr-only" id="role-description">
              {ROLE_DESCRIPTIONS[role]}
            </span>
          </div>

          <div className="operator">
            <span className="avatar" aria-hidden="true">
              {initials(operator)}
            </span>
            {operator}
          </div>
        </div>
      </header>

      <nav className="shell__nav" aria-label="Sections">
        <div className="nav-group">
          <p className="nav-group__label eyebrow">Workspace</p>
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="nav-link">
              {item.label}
              <span className="nav-link__count">{item.hint}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <main className="shell__main" id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <Toasts />
      <RouteAnnouncer />
    </div>
  );
}
