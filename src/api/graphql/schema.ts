/**
 * The schema.
 *
 * A real GraphQL schema, parsed and validated by graphql-js when the module
 * loads. Documents written against it are checked for unknown fields, wrong
 * argument types and bad variables before any resolver runs, exactly as a
 * server would check them.
 *
 * There is no separate API process. The schema executes in the browser against
 * the in memory store, so `npm run dev` remains the only command needed. Moving
 * to a hosted endpoint means changing the transport in `client.ts` and deleting
 * `resolvers.ts`. The documents in `documents.ts` would not change at all.
 */

export const typeDefs = /* GraphQL */ `
  enum ClearanceStatus {
    CLEARED
    PENDING
    RESTRICTED
    EXPIRED
    DISPUTED
  }

  enum RightType {
    MASTER
    MECHANICAL
    PERFORMANCE
    SYNC
  }

  enum Territory {
    GB
    US
    DE
    FR
    SE
    BR
    JP
    AU
    CA
    NG
  }

  enum SplitRole {
    Writer
    Publisher
    Label
    Performer
  }

  enum CatalogueSortField {
    title
    artist
    status
    streams30d
    lastReviewedAt
  }

  enum SortDirection {
    asc
    desc
  }

  enum DisputeStage {
    INTAKE
    EVIDENCE
    REVIEW
    RESOLUTION
    CLOSED
  }

  enum DisputePriority {
    LOW
    MEDIUM
    HIGH
    CRITICAL
  }

  enum DisputeOutcome {
    SPLITS_AMENDED
    CLAIM_UPHELD
    CLAIM_REJECTED
    WITHDRAWN
  }

  enum EvidenceKind {
    CONTRACT
    REGISTRATION
    CORRESPONDENCE
    STATEMENT
  }

  type Split {
    party: String!
    role: SplitRole!
    percent: Int!
  }

  type RightsRecord {
    id: ID!
    isrc: String!
    iswc: String!
    title: String!
    artist: String!
    label: String!
    publisher: String!
    rightType: RightType!
    status: ClearanceStatus!
    territories: [Territory!]!
    splits: [Split!]!
    effectiveFrom: String!
    effectiveTo: String
    lastReviewedAt: String!
    streams30d: Int!
    disputeId: ID
  }

  """
  Offset paging rather than cursors, deliberately. The console lets an operator
  jump straight to page 47, and a cursor cannot express that without walking
  every page in between.
  """
  type PageInfo {
    page: Int!
    pageSize: Int!
    pageCount: Int!
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
  }

  type StatusCount {
    status: ClearanceStatus!
    count: Int!
  }

  type CatalogueFacets {
    byStatus: [StatusCount!]!
    unbalanced: Int!
    withheldDisputes: Int!
  }

  type CatalogueConnection {
    nodes: [RightsRecord!]!
    totalCount: Int!
    pageInfo: PageInfo!
    "Counted across the whole filtered set, not just the page being viewed."
    facets: CatalogueFacets!
  }

  type EvidenceItem {
    id: ID!
    label: String!
    kind: EvidenceKind!
    addedBy: String!
    addedAt: String!
  }

  type DisputeEvent {
    id: ID!
    at: String!
    actor: String!
    summary: String!
  }

  type Dispute {
    id: ID!
    recordId: ID!
    recordTitle: String!
    recordArtist: String!
    claimant: String!
    respondent: String!
    reason: String!
    priority: DisputePriority!
    stage: DisputeStage!
    openedAt: String!
    withheldAmount: Int!
    evidence: [EvidenceItem!]!
    timeline: [DisputeEvent!]!
    outcome: DisputeOutcome
    rationale: String
  }

  type StageCount {
    stage: DisputeStage!
    count: Int!
  }

  type DisputeConnection {
    nodes: [Dispute!]!
    totalCount: Int!
    pageInfo: PageInfo!
    byStage: [StageCount!]!
    "Summed across the whole filtered set, not just the page being viewed."
    totalWithheld: Int!
  }

  """
  Every field is nullable. Omitting one means no constraint, which is why the
  client drops a filter rather than sending a sentinel value like "ALL".
  """
  input CatalogueFilter {
    search: String
    status: ClearanceStatus
    rightType: RightType
    territory: Territory
    unbalancedOnly: Boolean
  }

  input DisputeFilter {
    search: String
    stage: DisputeStage
  }

  input EvidenceItemInput {
    id: ID!
    label: String!
    kind: EvidenceKind!
    addedBy: String!
    addedAt: String!
  }

  input DisputeEventInput {
    id: ID!
    at: String!
    actor: String!
    summary: String!
  }

  input SaveDisputeInput {
    id: ID!
    stage: DisputeStage!
    outcome: DisputeOutcome
    rationale: String
    evidence: [EvidenceItemInput!]!
    timeline: [DisputeEventInput!]!
  }

  type Query {
    catalogue(
      filter: CatalogueFilter
      sortField: CatalogueSortField = streams30d
      sortDirection: SortDirection = desc
      page: Int = 1
      pageSize: Int = 25
    ): CatalogueConnection!

    record(id: ID!): RightsRecord

    disputes(
      filter: DisputeFilter
      page: Int = 1
      pageSize: Int = 25
    ): DisputeConnection!
  }

  type Mutation {
    "Persists a dispute after the workflow guards have allowed the move."
    saveDispute(input: SaveDisputeInput!): Dispute!
  }
`;
