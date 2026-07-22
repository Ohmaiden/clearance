/**
 * The pretend database.
 *
 * Everything past this file behaves as if it is talking to a server. Nothing
 * imports the arrays directly except the API layer, so swapping this for a real
 * REST or GraphQL backend later means rewriting `src/api` and nothing else.
 */

import type { Dispute, RightsRecord } from '@/domain/types';
import { generateDisputes, generateRecords } from './generate';

let records: RightsRecord[] = [];
let disputes: Dispute[] = [];

function ensureLoaded(): void {
  if (records.length === 0) {
    records = generateRecords();
    disputes = generateDisputes(records);
  }
}

export function allRecords(): RightsRecord[] {
  ensureLoaded();
  return records;
}

export function allDisputes(): Dispute[] {
  ensureLoaded();
  return disputes;
}

export function replaceDispute(updated: Dispute): void {
  ensureLoaded();
  disputes = disputes.map((dispute) => (dispute.id === updated.id ? updated : dispute));
}

/** Used by tests that need a clean slate between cases. */
export function resetStore(): void {
  records = [];
  disputes = [];
}
