/**
 * The operations this console sends.
 *
 * Kept as named documents in one file rather than inlined at call sites, so the
 * full set of queries the front end depends on can be read in one go. That is
 * the list you would hand to a backend team when asking what the client needs.
 *
 * Fragments are used where two operations select the same fields, which is how
 * you stop a query and a mutation drifting apart.
 */

import type {
  ClearanceStatus,
  Dispute,
  DisputeStage,
  RightsRecord,
} from '@/domain/types';

const RECORD_FIELDS = /* GraphQL */ `
  fragment RecordFields on RightsRecord {
    id
    isrc
    iswc
    title
    artist
    label
    publisher
    rightType
    status
    territories
    splits {
      party
      role
      percent
    }
    effectiveFrom
    effectiveTo
    lastReviewedAt
    streams30d
    disputeId
  }
`;

const DISPUTE_FIELDS = /* GraphQL */ `
  fragment DisputeFields on Dispute {
    id
    recordId
    recordTitle
    recordArtist
    claimant
    respondent
    reason
    priority
    stage
    openedAt
    withheldAmount
    evidence {
      id
      label
      kind
      addedBy
      addedAt
    }
    timeline {
      id
      at
      actor
      summary
    }
    outcome
    rationale
  }
`;

export const CATALOGUE_QUERY = /* GraphQL */ `
  ${RECORD_FIELDS}

  query Catalogue(
    $filter: CatalogueFilter
    $sortField: CatalogueSortField
    $sortDirection: SortDirection
    $page: Int
    $pageSize: Int
  ) {
    catalogue(
      filter: $filter
      sortField: $sortField
      sortDirection: $sortDirection
      page: $page
      pageSize: $pageSize
    ) {
      nodes {
        ...RecordFields
      }
      totalCount
      pageInfo {
        page
        pageSize
        pageCount
        hasNextPage
        hasPreviousPage
      }
      facets {
        byStatus {
          status
          count
        }
        unbalanced
        withheldDisputes
      }
    }
  }
`;

export const RECORD_QUERY = /* GraphQL */ `
  ${RECORD_FIELDS}

  query Record($id: ID!) {
    record(id: $id) {
      ...RecordFields
    }
  }
`;

export const DISPUTES_QUERY = /* GraphQL */ `
  ${DISPUTE_FIELDS}

  query Disputes($filter: DisputeFilter, $page: Int, $pageSize: Int) {
    disputes(filter: $filter, page: $page, pageSize: $pageSize) {
      nodes {
        ...DisputeFields
      }
      totalCount
      pageInfo {
        page
        pageSize
        pageCount
        hasNextPage
        hasPreviousPage
      }
      byStage {
        stage
        count
      }
      totalWithheld
    }
  }
`;

export const SAVE_DISPUTE_MUTATION = /* GraphQL */ `
  ${DISPUTE_FIELDS}

  mutation SaveDispute($input: SaveDisputeInput!) {
    saveDispute(input: $input) {
      ...DisputeFields
    }
  }
`;

/* Response shapes. Hand written here; a larger project would generate these
   from the schema with GraphQL Code Generator. */

export interface GraphQLPageInfo {
  page: number;
  pageSize: number;
  pageCount: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface CatalogueQueryData {
  catalogue: {
    nodes: RightsRecord[];
    totalCount: number;
    pageInfo: GraphQLPageInfo;
    facets: {
      byStatus: Array<{ status: ClearanceStatus; count: number }>;
      unbalanced: number;
      withheldDisputes: number;
    };
  };
}

export interface RecordQueryData {
  record: RightsRecord | null;
}

export interface DisputesQueryData {
  disputes: {
    nodes: Dispute[];
    totalCount: number;
    pageInfo: GraphQLPageInfo;
    byStage: Array<{ stage: DisputeStage; count: number }>;
    totalWithheld: number;
  };
}

export interface SaveDisputeData {
  saveDispute: Dispute;
}
