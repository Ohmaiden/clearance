/**
 * Domain vocabulary for the rights operations console.
 *
 * Everything here is plain data. No React, no fetching, no DOM. That keeps the
 * rules testable on their own and stops UI concerns leaking into the model.
 */

export const TERRITORIES = [
  'GB',
  'US',
  'DE',
  'FR',
  'SE',
  'BR',
  'JP',
  'AU',
  'CA',
  'NG',
] as const;
export type Territory = (typeof TERRITORIES)[number];

export const TERRITORY_NAMES: Record<Territory, string> = {
  GB: 'United Kingdom',
  US: 'United States',
  DE: 'Germany',
  FR: 'France',
  SE: 'Sweden',
  BR: 'Brazil',
  JP: 'Japan',
  AU: 'Australia',
  CA: 'Canada',
  NG: 'Nigeria',
};

export const RIGHT_TYPES = ['MASTER', 'MECHANICAL', 'PERFORMANCE', 'SYNC'] as const;
export type RightType = (typeof RIGHT_TYPES)[number];

export const RIGHT_TYPE_LABELS: Record<RightType, string> = {
  MASTER: 'Master',
  MECHANICAL: 'Mechanical',
  PERFORMANCE: 'Performance',
  SYNC: 'Sync',
};

export const CLEARANCE_STATUSES = [
  'CLEARED',
  'PENDING',
  'RESTRICTED',
  'EXPIRED',
  'DISPUTED',
] as const;
export type ClearanceStatus = (typeof CLEARANCE_STATUSES)[number];

export const CLEARANCE_STATUS_LABELS: Record<ClearanceStatus, string> = {
  CLEARED: 'Cleared',
  PENDING: 'Pending review',
  RESTRICTED: 'Restricted',
  EXPIRED: 'Expired',
  DISPUTED: 'Disputed',
};

/** A single party's share of a recording, expressed in whole percent. */
export interface Split {
  party: string;
  role: 'Writer' | 'Publisher' | 'Label' | 'Performer';
  percent: number;
}

export interface RightsRecord {
  id: string;
  /** International Standard Recording Code. Identifies the recording. */
  isrc: string;
  /** International Standard Musical Work Code. Identifies the underlying song. */
  iswc: string;
  title: string;
  artist: string;
  label: string;
  publisher: string;
  rightType: RightType;
  status: ClearanceStatus;
  territories: Territory[];
  splits: Split[];
  /** ISO date the licence takes effect. */
  effectiveFrom: string;
  /** ISO date the licence lapses, or null for an open ended grant. */
  effectiveTo: string | null;
  lastReviewedAt: string;
  streams30d: number;
  disputeId: string | null;
}

export const DISPUTE_STAGES = [
  'INTAKE',
  'EVIDENCE',
  'REVIEW',
  'RESOLUTION',
  'CLOSED',
] as const;
export type DisputeStage = (typeof DISPUTE_STAGES)[number];

export const DISPUTE_STAGE_LABELS: Record<DisputeStage, string> = {
  INTAKE: 'Intake',
  EVIDENCE: 'Evidence',
  REVIEW: 'Review',
  RESOLUTION: 'Resolution',
  CLOSED: 'Closed',
};

export type DisputePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type DisputeOutcome =
  | 'SPLITS_AMENDED'
  | 'CLAIM_UPHELD'
  | 'CLAIM_REJECTED'
  | 'WITHDRAWN';

export const DISPUTE_OUTCOME_LABELS: Record<DisputeOutcome, string> = {
  SPLITS_AMENDED: 'Splits amended',
  CLAIM_UPHELD: 'Claim upheld',
  CLAIM_REJECTED: 'Claim rejected',
  WITHDRAWN: 'Withdrawn by claimant',
};

export interface EvidenceItem {
  id: string;
  label: string;
  kind: 'CONTRACT' | 'REGISTRATION' | 'CORRESPONDENCE' | 'STATEMENT';
  addedBy: string;
  addedAt: string;
}

export interface DisputeEvent {
  id: string;
  at: string;
  actor: string;
  summary: string;
}

export interface Dispute {
  id: string;
  recordId: string;
  recordTitle: string;
  recordArtist: string;
  claimant: string;
  respondent: string;
  reason: string;
  priority: DisputePriority;
  stage: DisputeStage;
  openedAt: string;
  /** Amount of royalty income held back while the dispute is live, in GBP. */
  withheldAmount: number;
  evidence: EvidenceItem[];
  timeline: DisputeEvent[];
  outcome: DisputeOutcome | null;
  rationale: string | null;
}

/** A single row in the live operations feed. */
export interface ActivityEvent {
  id: string;
  at: string;
  kind: 'INGEST' | 'CLEARED' | 'DISPUTE_OPENED' | 'DISPUTE_CLOSED' | 'FLAG';
  message: string;
}

/** Splits are valid when every share is positive and the total is exactly 100. */
export function splitsTotal(splits: Split[]): number {
  return splits.reduce((sum, split) => sum + split.percent, 0);
}

export function splitsAreBalanced(splits: Split[]): boolean {
  return splits.every((split) => split.percent > 0) && splitsTotal(splits) === 100;
}
