/**
 * Who is signed in and what the network is doing.
 *
 * A real console would read the role from an identity provider. Here it is
 * switchable, because being able to see the same screen as a viewer and as an
 * administrator is the fastest way to check permission handling.
 */

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Permission, Role } from '@/domain/permissions';
import { can } from '@/domain/permissions';
import { configureNetwork } from '@/api/client';

export interface SessionValue {
  role: Role;
  operator: string;
  setRole: (role: Role) => void;
  allows: (permission: Permission) => boolean;
  /** When on, roughly a third of requests fail so error handling is visible. */
  unstableNetwork: boolean;
  setUnstableNetwork: (value: boolean) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export interface SessionProviderProps {
  children: ReactNode;
  initialRole?: Role;
  operator?: string;
}

export function SessionProvider({
  children,
  initialRole = 'rights_manager',
  operator = 'H. Adeyemi',
}: SessionProviderProps) {
  const [role, setRole] = useState<Role>(initialRole);
  const [unstableNetwork, setUnstable] = useState(false);

  const setUnstableNetwork = useCallback((value: boolean) => {
    setUnstable(value);
    configureNetwork({ failureRate: value ? 0.35 : 0 });
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      role,
      operator,
      setRole,
      allows: (permission: Permission) => can(role, permission),
      unstableNetwork,
      setUnstableNetwork,
    }),
    [role, operator, unstableNetwork, setUnstableNetwork],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside a SessionProvider');
  }
  return value;
}
