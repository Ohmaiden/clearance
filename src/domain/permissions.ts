/**
 * Role based access control.
 *
 * The matrix below is the single source of truth. The UI never hard codes a
 * role name to decide whether a control is usable, it asks `can()`. That means
 * a permission change is one line here, not a hunt through components.
 */

export const ROLES = ['viewer', 'analyst', 'rights_manager', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  viewer: 'Viewer',
  analyst: 'Analyst',
  rights_manager: 'Rights manager',
  admin: 'Administrator',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  viewer: 'Read only access to the catalogue and dispute summaries.',
  analyst: 'Can gather evidence and move disputes into review.',
  rights_manager: 'Can amend splits and decide dispute outcomes.',
  admin: 'Full access, including reassignment and the audit log.',
};

export const PERMISSIONS = [
  'catalogue:read',
  'catalogue:export',
  'record:edit_splits',
  'dispute:read',
  'dispute:comment',
  'dispute:add_evidence',
  'dispute:advance',
  'dispute:resolve',
  'dispute:reassign',
  'audit:read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  'catalogue:read': 'View catalogue',
  'catalogue:export': 'Export catalogue',
  'record:edit_splits': 'Amend ownership splits',
  'dispute:read': 'View disputes',
  'dispute:comment': 'Comment on disputes',
  'dispute:add_evidence': 'Attach evidence',
  'dispute:advance': 'Move a dispute to the next stage',
  'dispute:resolve': 'Record a dispute outcome',
  'dispute:reassign': 'Reassign a dispute',
  'audit:read': 'Read the audit log',
};

const MATRIX: Record<Role, readonly Permission[]> = {
  viewer: ['catalogue:read', 'dispute:read'],
  analyst: [
    'catalogue:read',
    'catalogue:export',
    'dispute:read',
    'dispute:comment',
    'dispute:add_evidence',
    'dispute:advance',
  ],
  rights_manager: [
    'catalogue:read',
    'catalogue:export',
    'record:edit_splits',
    'dispute:read',
    'dispute:comment',
    'dispute:add_evidence',
    'dispute:advance',
    'dispute:resolve',
  ],
  admin: [...PERMISSIONS],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function permissionsFor(role: Role): readonly Permission[] {
  return MATRIX[role];
}

/**
 * Message shown next to a control the current role cannot use. Controls are
 * disabled rather than hidden so people can see the action exists and know who
 * to ask, which is what enterprise operators actually want.
 */
export function deniedReason(role: Role, permission: Permission): string {
  const allowed = ROLES.filter((r) => can(r, permission)).map((r) => ROLE_LABELS[r]);
  return `${ROLE_LABELS[role]} cannot ${PERMISSION_LABELS[permission].toLowerCase()}. Available to: ${allowed.join(', ')}.`;
}
