import { describe, expect, it } from 'vitest';
import { ROLES, can, deniedReason, permissionsFor } from './permissions';

describe('permission matrix', () => {
  it('gives every role read access to the catalogue', () => {
    for (const role of ROLES) {
      expect(can(role, 'catalogue:read')).toBe(true);
    }
  });

  it('stops a viewer changing anything', () => {
    expect(can('viewer', 'record:edit_splits')).toBe(false);
    expect(can('viewer', 'dispute:advance')).toBe(false);
    expect(can('viewer', 'dispute:resolve')).toBe(false);
    expect(can('viewer', 'catalogue:export')).toBe(false);
  });

  it('lets an analyst gather evidence but not decide the outcome', () => {
    expect(can('analyst', 'dispute:add_evidence')).toBe(true);
    expect(can('analyst', 'dispute:advance')).toBe(true);
    expect(can('analyst', 'dispute:resolve')).toBe(false);
  });

  it('lets a rights manager resolve but not reassign', () => {
    expect(can('rights_manager', 'dispute:resolve')).toBe(true);
    expect(can('rights_manager', 'record:edit_splits')).toBe(true);
    expect(can('rights_manager', 'dispute:reassign')).toBe(false);
  });

  it('gives an administrator everything', () => {
    expect(permissionsFor('admin')).toHaveLength(10);
    expect(can('admin', 'audit:read')).toBe(true);
  });

  it('names the roles that can perform a denied action', () => {
    const message = deniedReason('viewer', 'dispute:resolve');
    expect(message).toContain('Viewer cannot');
    expect(message).toContain('Rights manager');
    expect(message).toContain('Administrator');
  });
});
