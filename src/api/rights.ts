/**
 * Catalogue endpoint.
 *
 * `queryRecords` is the engine: filtering, sorting and paging happen there,
 * before a response is built, so the client receives 25 rows and a total rather
 * than the whole 4,800. It is exported and unit tested on its own.
 *
 * `fetchCatalogue` is the transport: it sends a GraphQL document and maps the
 * response onto the shape the table renders.
 */

import type {
  ClearanceStatus,
  RightType,
  RightsRecord,
  Territory,
} from '@/domain/types';
import { splitsAreBalanced } from '@/domain/types';
import { execute } from './graphql/client';
import type { CatalogueQueryData, RecordQueryData } from './graphql/documents';
import { CATALOGUE_QUERY, RECORD_QUERY } from './graphql/documents';
import { ApiError } from './client';

export const SORTABLE_FIELDS = [
  'title',
  'artist',
  'status',
  'streams30d',
  'lastReviewedAt',
] as const;
export type SortField = (typeof SORTABLE_FIELDS)[number];
export type SortDirection = 'asc' | 'desc';

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export interface CatalogueQuery {
  search: string;
  status: ClearanceStatus | 'ALL';
  rightType: RightType | 'ALL';
  territory: Territory | 'ALL';
  unbalancedOnly: boolean;
  sortField: SortField;
  sortDirection: SortDirection;
  page: number;
  pageSize: PageSize;
}

export const DEFAULT_QUERY: CatalogueQuery = {
  search: '',
  status: 'ALL',
  rightType: 'ALL',
  territory: 'ALL',
  unbalancedOnly: false,
  sortField: 'streams30d',
  sortDirection: 'desc',
  page: 1,
  pageSize: 25,
};

export interface CataloguePage {
  items: RightsRecord[];
  total: number;
  page: number;
  pageSize: PageSize;
  pageCount: number;
  /** Counts across the filtered set, used for the summary strip. */
  facets: {
    byStatus: Record<ClearanceStatus, number>;
    unbalanced: number;
    withheldDisputes: number;
  };
}

function matches(record: RightsRecord, query: CatalogueQuery): boolean {
  if (query.status !== 'ALL' && record.status !== query.status) return false;
  if (query.rightType !== 'ALL' && record.rightType !== query.rightType) return false;
  if (query.territory !== 'ALL' && !record.territories.includes(query.territory)) {
    return false;
  }
  if (query.unbalancedOnly && splitsAreBalanced(record.splits)) return false;

  const term = query.search.trim().toLowerCase();
  if (term.length === 0) return true;

  return (
    record.title.toLowerCase().includes(term) ||
    record.artist.toLowerCase().includes(term) ||
    record.isrc.toLowerCase().includes(term) ||
    record.iswc.toLowerCase().includes(term) ||
    record.label.toLowerCase().includes(term) ||
    record.publisher.toLowerCase().includes(term)
  );
}

function compare(a: RightsRecord, b: RightsRecord, field: SortField): number {
  const left = a[field];
  const right = b[field];
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right));
}

/** Exported separately so the paging maths can be unit tested without timers. */
export function queryRecords(
  source: RightsRecord[],
  query: CatalogueQuery,
): CataloguePage {
  const filtered = source.filter((record) => matches(record, query));

  const sorted = [...filtered].sort((a, b) => {
    const result = compare(a, b, query.sortField);
    return query.sortDirection === 'asc' ? result : -result;
  });

  const pageCount = Math.max(1, Math.ceil(sorted.length / query.pageSize));
  const page = Math.min(Math.max(1, query.page), pageCount);
  const start = (page - 1) * query.pageSize;

  const byStatus = {
    CLEARED: 0,
    PENDING: 0,
    RESTRICTED: 0,
    EXPIRED: 0,
    DISPUTED: 0,
  } as Record<ClearanceStatus, number>;

  let unbalanced = 0;
  for (const record of filtered) {
    byStatus[record.status] += 1;
    if (!splitsAreBalanced(record.splits)) unbalanced += 1;
  }

  return {
    items: sorted.slice(start, start + query.pageSize),
    total: sorted.length,
    page,
    pageSize: query.pageSize,
    pageCount,
    facets: {
      byStatus,
      unbalanced,
      withheldDisputes: byStatus.DISPUTED,
    },
  };
}

/**
 * A filter set to 'ALL' means no constraint, so it is omitted from the GraphQL
 * variables rather than sent as a sentinel string. Omission is how GraphQL
 * expresses "no opinion"; a magic value would have to be understood by both
 * sides and kept in sync.
 */
function toFilterInput(query: CatalogueQuery) {
  const filter: Record<string, unknown> = {};
  if (query.search.trim().length > 0) filter.search = query.search.trim();
  if (query.status !== 'ALL') filter.status = query.status;
  if (query.rightType !== 'ALL') filter.rightType = query.rightType;
  if (query.territory !== 'ALL') filter.territory = query.territory;
  if (query.unbalancedOnly) filter.unbalancedOnly = true;
  return Object.keys(filter).length > 0 ? filter : null;
}

export async function fetchCatalogue(
  query: CatalogueQuery,
  signal?: AbortSignal,
): Promise<CataloguePage> {
  const data = await execute<CatalogueQueryData>(
    CATALOGUE_QUERY,
    {
      filter: toFilterInput(query),
      sortField: query.sortField,
      sortDirection: query.sortDirection,
      page: query.page,
      pageSize: query.pageSize,
    },
    { signal },
  );

  const { nodes, totalCount, pageInfo, facets } = data.catalogue;

  // The schema returns facet counts as a list, which is the extensible shape.
  // The table wants a lookup, so map once here at the boundary.
  const byStatus = {
    CLEARED: 0,
    PENDING: 0,
    RESTRICTED: 0,
    EXPIRED: 0,
    DISPUTED: 0,
  } as Record<ClearanceStatus, number>;

  for (const entry of facets.byStatus) byStatus[entry.status] = entry.count;

  return {
    items: nodes,
    total: totalCount,
    page: pageInfo.page,
    pageSize: pageInfo.pageSize as PageSize,
    pageCount: pageInfo.pageCount,
    facets: {
      byStatus,
      unbalanced: facets.unbalanced,
      withheldDisputes: facets.withheldDisputes,
    },
  };
}

export async function fetchRecord(
  id: string,
  signal?: AbortSignal,
): Promise<RightsRecord> {
  const data = await execute<RecordQueryData>(RECORD_QUERY, { id }, { signal });

  // A nullable field returning null is a valid response, not a transport
  // failure, so it is turned into an error here rather than in the client.
  if (!data.record) {
    throw new ApiError(`No rights record with id ${id}`, 404, false);
  }

  return data.record;
}
