import type { ButtonHTMLAttributes } from 'react';
import { useId } from 'react';
import type { Permission } from '@/domain/permissions';
import { deniedReason } from '@/domain/permissions';
import { useSession } from '@/state/SessionContext';

export interface PermissionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  permission: Permission;
  /** Extra reason to block the action beyond the permission check. */
  blockedReason?: string | null;
  showReason?: boolean;
}

/**
 * A button gated on a permission.
 *
 * It stays in the DOM and stays focusable when the role is not allowed. Hiding
 * the control would leave someone hunting for a button that is not there;
 * marking it aria-disabled with a described reason tells them exactly which
 * role can do it instead.
 */
export function PermissionButton({
  permission,
  blockedReason = null,
  showReason = true,
  className = 'btn',
  children,
  onClick,
  ...rest
}: PermissionButtonProps) {
  const { role, allows } = useSession();
  const reasonId = useId();

  const permitted = allows(permission);
  const reason = !permitted ? deniedReason(role, permission) : blockedReason;
  const blocked = reason !== null;

  return (
    <span>
      <button
        {...rest}
        type={rest.type ?? 'button'}
        className={className}
        aria-disabled={blocked || undefined}
        aria-describedby={blocked && showReason ? reasonId : undefined}
        onClick={(event) => {
          if (blocked) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
      >
        {children}
      </button>
      {blocked && showReason ? (
        <span className="denied-note" id={reasonId} role="note">
          {reason}
        </span>
      ) : null}
    </span>
  );
}
