/**
 * Disputes endpoint plus the live operations feed.
 *
 * The feed models a push connection. Real code here would open a WebSocket or
 * an EventSource; the subscribe/unsubscribe shape is identical, so the
 * component that consumes it would not change.
 */

import type { ActivityEvent, Dispute, DisputeStage } from '@/domain/types';
import { allRecords } from '@/data/store';
import type { PageSize } from './rights';
import { execute } from './graphql/client';
import type { DisputesQueryData, SaveDisputeData } from './graphql/documents';
import { DISPUTES_QUERY, SAVE_DISPUTE_MUTATION } from './graphql/documents';

export interface DisputeQuery {
  stage: DisputeStage | 'ALL';
  search: string;
  page: number;
  pageSize: PageSize;
}

export const DEFAULT_DISPUTE_QUERY: DisputeQuery = {
  stage: 'ALL',
  search: '',
  page: 1,
  pageSize: 25,
};

export interface DisputeList {
  items: Dispute[];
  total: number;
  page: number;
  pageSize: PageSize;
  pageCount: number;
  byStage: Record<DisputeStage, number>;
  /** Summed across the whole filtered set, not just the visible page. */
  totalWithheld: number;
}

export function queryDisputes(source: Dispute[], query: DisputeQuery): DisputeList {
  const term = query.search.trim().toLowerCase();

  const items = source.filter((dispute) => {
    if (query.stage !== 'ALL' && dispute.stage !== query.stage) return false;
    if (term.length === 0) return true;
    return (
      dispute.id.toLowerCase().includes(term) ||
      dispute.recordTitle.toLowerCase().includes(term) ||
      dispute.recordArtist.toLowerCase().includes(term) ||
      dispute.claimant.toLowerCase().includes(term)
    );
  });

  const byStage: Record<DisputeStage, number> = {
    INTAKE: 0,
    EVIDENCE: 0,
    REVIEW: 0,
    RESOLUTION: 0,
    CLOSED: 0,
  };
  for (const dispute of source) byStage[dispute.stage] += 1;

  const priorityWeight = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
  const sorted = [...items].sort(
    (a, b) => priorityWeight[a.priority] - priorityWeight[b.priority],
  );

  const pageCount = Math.max(1, Math.ceil(sorted.length / query.pageSize));
  const page = Math.min(Math.max(1, query.page), pageCount);
  const start = (page - 1) * query.pageSize;

  return {
    items: sorted.slice(start, start + query.pageSize),
    total: sorted.length,
    page,
    pageSize: query.pageSize,
    pageCount,
    byStage,
    totalWithheld: sorted.reduce((sum, dispute) => sum + dispute.withheldAmount, 0),
  };
}

export async function fetchDisputes(
  query: DisputeQuery,
  signal?: AbortSignal,
): Promise<DisputeList> {
  const filter: Record<string, unknown> = {};
  if (query.search.trim().length > 0) filter.search = query.search.trim();
  if (query.stage !== 'ALL') filter.stage = query.stage;

  const data = await execute<DisputesQueryData>(
    DISPUTES_QUERY,
    {
      filter: Object.keys(filter).length > 0 ? filter : null,
      page: query.page,
      pageSize: query.pageSize,
    },
    { signal },
  );

  const { nodes, totalCount, pageInfo, byStage, totalWithheld } = data.disputes;

  const stageCounts: Record<DisputeStage, number> = {
    INTAKE: 0,
    EVIDENCE: 0,
    REVIEW: 0,
    RESOLUTION: 0,
    CLOSED: 0,
  };
  for (const entry of byStage) stageCounts[entry.stage] = entry.count;

  return {
    items: nodes,
    total: totalCount,
    page: pageInfo.page,
    pageSize: pageInfo.pageSize as PageSize,
    pageCount: pageInfo.pageCount,
    byStage: stageCounts,
    totalWithheld,
  };
}

/**
 * Sends only the fields a dispute decision can change. Posting the whole object
 * back would let a stale client overwrite fields it never edited.
 */
export async function saveDispute(
  dispute: Dispute,
  signal?: AbortSignal,
): Promise<Dispute> {
  const data = await execute<SaveDisputeData>(
    SAVE_DISPUTE_MUTATION,
    {
      input: {
        id: dispute.id,
        stage: dispute.stage,
        outcome: dispute.outcome,
        rationale: dispute.rationale,
        evidence: dispute.evidence,
        timeline: dispute.timeline,
      },
    },
    { signal },
  );

  return data.saveDispute;
}

const ACTIVITY_TEMPLATES: Array<[ActivityEvent['kind'], (title: string) => string]> = [
  ['INGEST', (title) => `Ingested a new master registration for "${title}".`],
  ['CLEARED', (title) => `"${title}" cleared for all requested territories.`],
  ['DISPUTE_OPENED', (title) => `Ownership conflict raised against "${title}".`],
  ['DISPUTE_CLOSED', (title) => `Dispute on "${title}" closed, royalties released.`],
  ['FLAG', (title) => `Splits on "${title}" do not total 100 percent.`],
];

export type ActivityListener = (event: ActivityEvent) => void;

/**
 * Start the feed. Returns an unsubscribe function, the same contract a real
 * socket wrapper would give you.
 */
export function subscribeActivity(
  listener: ActivityListener,
  intervalMs = 2600,
): () => void {
  const records = allRecords();
  let counter = 0;

  const timer = setInterval(() => {
    const record = records[Math.floor(Math.random() * records.length)];
    const [kind, template] =
      ACTIVITY_TEMPLATES[Math.floor(Math.random() * ACTIVITY_TEMPLATES.length)];
    counter += 1;
    listener({
      id: `ACT-${Date.now()}-${counter}`,
      at: new Date().toISOString(),
      kind,
      message: template(record.title),
    });
  }, intervalMs);

  return () => clearInterval(timer);
}
