import { describe, expect, it } from 'vitest';
import type { Dispute } from './types';
import { advance, blockingReason, nextStage, progress } from './workflow';

function makeDispute(overrides: Partial<Dispute> = {}): Dispute {
  return {
    id: 'DSP-0001',
    recordId: 'RC-00001',
    recordTitle: 'Paper Harbour',
    recordArtist: 'Ada Mbeki',
    claimant: 'Redwing Publishing',
    respondent: 'Northline Records',
    reason: 'Writer share claimed by a second publisher',
    priority: 'HIGH',
    stage: 'INTAKE',
    openedAt: '2026-01-14',
    withheldAmount: 12_400,
    evidence: [],
    timeline: [],
    outcome: null,
    rationale: null,
    ...overrides,
  };
}

describe('dispute workflow', () => {
  it('walks the stages in order and stops at closed', () => {
    expect(nextStage('INTAKE')).toBe('EVIDENCE');
    expect(nextStage('RESOLUTION')).toBe('CLOSED');
    expect(nextStage('CLOSED')).toBeNull();
  });

  it('reports progress as a fraction', () => {
    expect(progress('INTAKE')).toBe(0);
    expect(progress('CLOSED')).toBe(1);
  });

  it('lets an analyst leave intake', () => {
    const result = advance({
      dispute: makeDispute(),
      role: 'analyst',
      actor: 'H. Adeyemi',
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.dispute.stage).toBe('EVIDENCE');
  });

  it('refuses to move a dispute when the role lacks the permission', () => {
    const result = advance({
      dispute: makeDispute(),
      role: 'viewer',
      actor: 'H. Adeyemi',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('Viewer cannot');
  });

  it('blocks review until two pieces of evidence are attached', () => {
    const withOne = makeDispute({
      stage: 'EVIDENCE',
      evidence: [
        {
          id: 'E1',
          kind: 'CONTRACT',
          label: 'Signed split sheet',
          addedBy: 'H. Adeyemi',
          addedAt: '2026-02-01',
        },
      ],
    });

    expect(blockingReason({ dispute: withOne, role: 'analyst', actor: 'H' })).toContain(
      'Attach 1 more document',
    );

    const withTwo = {
      ...withOne,
      evidence: [...withOne.evidence, { ...withOne.evidence[0], id: 'E2' }],
    };
    expect(blockingReason({ dispute: withTwo, role: 'analyst', actor: 'H' })).toBeNull();
  });

  it('will not close a dispute without an outcome', () => {
    const dispute = makeDispute({ stage: 'RESOLUTION' });
    const result = advance({ dispute, role: 'rights_manager', actor: 'H' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('Choose an outcome');
  });

  it('will not close a dispute on a one word rationale', () => {
    const dispute = makeDispute({ stage: 'RESOLUTION' });
    const result = advance({
      dispute,
      role: 'rights_manager',
      actor: 'H',
      outcome: 'CLAIM_UPHELD',
      rationale: 'Fine',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('at least 24 characters');
  });

  it('closes cleanly with an outcome and reasoning, and records the actor', () => {
    const dispute = makeDispute({ stage: 'RESOLUTION' });
    const result = advance({
      dispute,
      role: 'rights_manager',
      actor: 'L. Bergstrom',
      outcome: 'SPLITS_AMENDED',
      rationale: 'Registration extract confirmed the claimant share of 12.5 percent.',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.dispute.stage).toBe('CLOSED');
    expect(result.dispute.outcome).toBe('SPLITS_AMENDED');
    expect(result.dispute.timeline).toHaveLength(1);
    expect(result.dispute.timeline[0].actor).toBe('L. Bergstrom');
  });

  it('never mutates the dispute it was given', () => {
    const dispute = makeDispute();
    advance({ dispute, role: 'admin', actor: 'H' });
    expect(dispute.stage).toBe('INTAKE');
    expect(dispute.timeline).toHaveLength(0);
  });

  it('refuses to advance a closed dispute', () => {
    const dispute = makeDispute({ stage: 'CLOSED' });
    const result = advance({ dispute, role: 'admin', actor: 'H' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('closed');
  });
});
