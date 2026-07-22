/**
 * The dispute state machine.
 *
 * A dispute walks Intake -> Evidence -> Review -> Resolution -> Closed. Each
 * step has a guard: a rule that must hold before the move is allowed, plus the
 * permission the actor needs. `advance` is a pure function, so every rule in
 * here is unit testable without rendering anything.
 */

import type { Dispute, DisputeOutcome, DisputeStage } from './types';
import { DISPUTE_STAGES } from './types';
import type { Permission, Role } from './permissions';
import { can, ROLE_LABELS } from './permissions';

export interface StageDefinition {
  stage: DisputeStage;
  title: string;
  /** What the operator is being asked to do at this step. */
  instruction: string;
  /** Permission required to leave this stage. */
  requires: Permission;
}

export const STAGE_DEFINITIONS: readonly StageDefinition[] = [
  {
    stage: 'INTAKE',
    title: 'Intake',
    instruction: 'Confirm the claim details and who is on each side.',
    requires: 'dispute:advance',
  },
  {
    stage: 'EVIDENCE',
    title: 'Evidence',
    instruction: 'Attach at least two documents supporting or refuting the claim.',
    requires: 'dispute:add_evidence',
  },
  {
    stage: 'REVIEW',
    title: 'Review',
    instruction: 'Check the evidence against the registered splits.',
    requires: 'dispute:advance',
  },
  {
    stage: 'RESOLUTION',
    title: 'Resolution',
    instruction: 'Record the outcome and the reasoning behind it.',
    requires: 'dispute:resolve',
  },
  {
    stage: 'CLOSED',
    title: 'Closed',
    instruction: 'The dispute is settled and royalties are released.',
    requires: 'dispute:resolve',
  },
];

export const MINIMUM_EVIDENCE = 2;
export const MINIMUM_RATIONALE_LENGTH = 24;

export function stageIndex(stage: DisputeStage): number {
  return DISPUTE_STAGES.indexOf(stage);
}

export function nextStage(stage: DisputeStage): DisputeStage | null {
  const index = stageIndex(stage);
  return index >= 0 && index < DISPUTE_STAGES.length - 1
    ? DISPUTE_STAGES[index + 1]
    : null;
}

export function definitionFor(stage: DisputeStage): StageDefinition {
  const found = STAGE_DEFINITIONS.find((entry) => entry.stage === stage);
  if (!found) throw new Error(`Unknown dispute stage: ${stage}`);
  return found;
}

export interface AdvanceInput {
  dispute: Dispute;
  role: Role;
  actor: string;
  /** Only read when leaving the Resolution stage. */
  outcome?: DisputeOutcome | null;
  rationale?: string;
}

export type AdvanceResult =
  | { ok: true; dispute: Dispute }
  | { ok: false; reason: string };

/**
 * Check whether the move is allowed without performing it. The wizard uses this
 * to explain why the next button is disabled instead of leaving people guessing.
 */
export function blockingReason(input: AdvanceInput): string | null {
  const { dispute, role, outcome, rationale } = input;
  const target = nextStage(dispute.stage);

  if (target === null) {
    return 'This dispute is closed. No further stages remain.';
  }

  const definition = definitionFor(dispute.stage);
  if (!can(role, definition.requires)) {
    return `${ROLE_LABELS[role]} cannot move a dispute out of ${definition.title.toLowerCase()}.`;
  }

  if (dispute.stage === 'EVIDENCE' && dispute.evidence.length < MINIMUM_EVIDENCE) {
    const missing = MINIMUM_EVIDENCE - dispute.evidence.length;
    return `Attach ${missing} more document${missing === 1 ? '' : 's'} before moving to review.`;
  }

  if (dispute.stage === 'RESOLUTION') {
    if (!outcome) {
      return 'Choose an outcome before closing the dispute.';
    }
    const text = (rationale ?? '').trim();
    if (text.length < MINIMUM_RATIONALE_LENGTH) {
      return `Reasoning needs at least ${MINIMUM_RATIONALE_LENGTH} characters. Currently ${text.length}.`;
    }
  }

  return null;
}

export function canAdvance(input: AdvanceInput): boolean {
  return blockingReason(input) === null;
}

/**
 * Move a dispute one stage forward. Returns a new dispute, never mutates the
 * one passed in, so React state updates stay predictable.
 */
export function advance(input: AdvanceInput): AdvanceResult {
  const reason = blockingReason(input);
  if (reason !== null) {
    return { ok: false, reason };
  }

  const { dispute, actor, outcome, rationale } = input;
  const target = nextStage(dispute.stage);
  if (target === null) {
    return { ok: false, reason: 'This dispute is closed. No further stages remain.' };
  }

  const at = new Date().toISOString();
  const summary =
    target === 'CLOSED'
      ? `Closed with outcome: ${outcome}`
      : `Moved from ${dispute.stage.toLowerCase()} to ${target.toLowerCase()}`;

  return {
    ok: true,
    dispute: {
      ...dispute,
      stage: target,
      outcome: target === 'CLOSED' ? (outcome ?? null) : dispute.outcome,
      rationale: target === 'CLOSED' ? (rationale ?? '').trim() : dispute.rationale,
      timeline: [
        ...dispute.timeline,
        { id: `${dispute.id}-EV${dispute.timeline.length + 1}`, at, actor, summary },
      ],
    },
  };
}

/** Progress through the workflow as a fraction, used by the stepper bar. */
export function progress(stage: DisputeStage): number {
  return stageIndex(stage) / (DISPUTE_STAGES.length - 1);
}
