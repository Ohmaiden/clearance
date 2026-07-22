/**
 * Resolvers.
 *
 * These stand in for a server. They delegate to the same pure query engines the
 * unit tests exercise directly, so filtering and paging have one implementation
 * rather than two that can drift apart.
 *
 * This is the only file that gets deleted when moving to a real endpoint.
 */

import type { ClearanceStatus, Dispute, DisputeStage, RightType, Territory } from '@/domain/types';
import { CLEARANCE_STATUSES, DISPUTE_STAGES } from '@/domain/types';
import { allDisputes, allRecords, replaceDispute } from '@/data/store';
import type { CatalogueQuery, PageSize, SortDirection, SortField } from '../rights';
import { queryRecords } from '../rights';
import type { DisputeQuery } from '../disputes';
import { queryDisputes } from '../disputes';

interface CatalogueArgs {
  filter?: {
    search?: string | null;
    status?: ClearanceStatus | null;
    rightType?: RightType | null;
    territory?: Territory | null;
    unbalancedOnly?: boolean | null;
  } | null;
  sortField?: SortField;
  sortDirection?: SortDirection;
  page?: number;
  pageSize?: number;
}

interface DisputeArgs {
  filter?: { search?: string | null; stage?: DisputeStage | null } | null;
  page?: number;
  pageSize?: number;
}

interface SaveDisputeArgs {
  input: Pick<
    Dispute,
    'id' | 'stage' | 'outcome' | 'rationale' | 'evidence' | 'timeline'
  >;
}

function buildPageInfo(page: number, pageSize: number, pageCount: number) {
  return {
    page,
    pageSize,
    pageCount,
    hasNextPage: page < pageCount,
    hasPreviousPage: page > 1,
  };
}

export const rootValue = {
  catalogue(args: CatalogueArgs) {
    const filter = args.filter ?? {};

    // A missing filter field means no constraint. The query engine uses 'ALL'
    // as its sentinel internally, so translate at the boundary.
    const query: CatalogueQuery = {
      search: filter.search ?? '',
      status: filter.status ?? 'ALL',
      rightType: filter.rightType ?? 'ALL',
      territory: filter.territory ?? 'ALL',
      unbalancedOnly: filter.unbalancedOnly ?? false,
      sortField: args.sortField ?? 'streams30d',
      sortDirection: args.sortDirection ?? 'desc',
      page: args.page ?? 1,
      pageSize: (args.pageSize ?? 25) as PageSize,
    };

    const result = queryRecords(allRecords(), query);

    return {
      nodes: result.items,
      totalCount: result.total,
      pageInfo: buildPageInfo(result.page, result.pageSize, result.pageCount),
      facets: {
        byStatus: CLEARANCE_STATUSES.map((status) => ({
          status,
          count: result.facets.byStatus[status],
        })),
        unbalanced: result.facets.unbalanced,
        withheldDisputes: result.facets.withheldDisputes,
      },
    };
  },

  record({ id }: { id: string }) {
    return allRecords().find((entry) => entry.id === id) ?? null;
  },

  disputes(args: DisputeArgs) {
    const filter = args.filter ?? {};

    const query: DisputeQuery = {
      search: filter.search ?? '',
      stage: filter.stage ?? 'ALL',
      page: args.page ?? 1,
      pageSize: (args.pageSize ?? 25) as PageSize,
    };

    const result = queryDisputes(allDisputes(), query);

    return {
      nodes: result.items,
      totalCount: result.total,
      pageInfo: buildPageInfo(result.page, result.pageSize, result.pageCount),
      byStage: DISPUTE_STAGES.map((stage) => ({ stage, count: result.byStage[stage] })),
      totalWithheld: result.totalWithheld,
    };
  },

  saveDispute({ input }: SaveDisputeArgs) {
    const existing = allDisputes().find((dispute) => dispute.id === input.id);

    if (!existing) {
      // Thrown inside a resolver, this lands in the response `errors` array
      // rather than as a transport failure. That is how GraphQL reports it.
      throw new Error(`No dispute with id ${input.id}`);
    }

    const updated: Dispute = {
      ...existing,
      stage: input.stage,
      outcome: input.outcome ?? null,
      rationale: input.rationale ?? null,
      evidence: input.evidence,
      timeline: input.timeline,
    };

    replaceDispute(updated);
    return updated;
  },
};
