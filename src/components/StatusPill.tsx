import type { ClearanceStatus, DisputePriority } from '@/domain/types';
import { CLEARANCE_STATUS_LABELS } from '@/domain/types';

/**
 * Status never relies on colour alone: every pill carries its own word, and
 * priority pills use a round marker against the square used by clearance
 * status, so the two are separable in greyscale.
 */
export function StatusPill({ status }: { status: ClearanceStatus }) {
  return (
    <span className={`pill pill--${status}`}>
      <span className="pill__dot" aria-hidden="true" />
      {CLEARANCE_STATUS_LABELS[status]}
    </span>
  );
}

const PRIORITY_LABELS: Record<DisputePriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical',
};

export function PriorityPill({ priority }: { priority: DisputePriority }) {
  return (
    <span className={`pill pill--priority pill--${priority}`}>
      <span className="pill__dot" aria-hidden="true" />
      {PRIORITY_LABELS[priority]} priority
    </span>
  );
}
