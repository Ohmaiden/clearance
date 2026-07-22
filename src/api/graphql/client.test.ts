import { beforeEach, describe, expect, it } from 'vitest';
import { validate, parse } from 'graphql';
import { configureNetwork } from '../client';
import { resetStore } from '@/data/store';
import { GraphQLRequestError, execute, schema } from './client';
import {
  CATALOGUE_QUERY,
  DISPUTES_QUERY,
  RECORD_QUERY,
  SAVE_DISPUTE_MUTATION,
} from './documents';
import type { CatalogueQueryData, DisputesQueryData } from './documents';

beforeEach(() => {
  resetStore();
  configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 0 });
});

describe('GraphQL schema', () => {
  it('builds without error', () => {
    expect(schema.getQueryType()?.name).toBe('Query');
    expect(schema.getMutationType()?.name).toBe('Mutation');
  });

  // If a document ever drifts from the schema, this fails at test time rather
  // than showing an empty table in production.
  it.each([
    ['Catalogue', CATALOGUE_QUERY],
    ['Record', RECORD_QUERY],
    ['Disputes', DISPUTES_QUERY],
    ['SaveDispute', SAVE_DISPUTE_MUTATION],
  ])('validates the %s document against the schema', (_name, document) => {
    expect(validate(schema, parse(document))).toEqual([]);
  });

  it('rejects a query asking for a field that does not exist', () => {
    const errors = validate(
      schema,
      parse('{ catalogue { nodes { notARealField } } }'),
    );
    expect(errors).not.toHaveLength(0);
    expect(errors[0].message).toMatch(/notARealField/);
  });
});

describe('GraphQL execution', () => {
  it('returns a page of records with paging metadata', async () => {
    const data = await execute<CatalogueQueryData>(CATALOGUE_QUERY, {
      page: 1,
      pageSize: 10,
    });

    expect(data.catalogue.nodes).toHaveLength(10);
    expect(data.catalogue.totalCount).toBe(4800);
    expect(data.catalogue.pageInfo).toMatchObject({
      page: 1,
      pageCount: 480,
      hasNextPage: true,
      hasPreviousPage: false,
    });
  });

  it('applies a filter passed as a variable', async () => {
    const data = await execute<CatalogueQueryData>(CATALOGUE_QUERY, {
      filter: { status: 'DISPUTED' },
      pageSize: 25,
    });

    expect(data.catalogue.totalCount).toBeLessThan(4800);
    expect(data.catalogue.nodes.every((node) => node.status === 'DISPUTED')).toBe(true);
  });

  it('treats an omitted filter as no constraint', async () => {
    const withNull = await execute<CatalogueQueryData>(CATALOGUE_QUERY, {
      filter: null,
    });
    const without = await execute<CatalogueQueryData>(CATALOGUE_QUERY, {});
    expect(withNull.catalogue.totalCount).toBe(without.catalogue.totalCount);
  });

  it('rejects a variable of the wrong type before running a resolver', async () => {
    await expect(
      execute(CATALOGUE_QUERY, { filter: { status: 'NOT_A_STATUS' } }),
    ).rejects.toBeInstanceOf(GraphQLRequestError);
  });

  it('surfaces a resolver error through the errors array', async () => {
    const failing = execute(SAVE_DISPUTE_MUTATION, {
      input: {
        id: 'DSP-DOES-NOT-EXIST',
        stage: 'CLOSED',
        outcome: 'CLAIM_UPHELD',
        rationale: 'Test',
        evidence: [],
        timeline: [],
      },
    });

    await expect(failing).rejects.toBeInstanceOf(GraphQLRequestError);
    await expect(failing).rejects.toThrow(/No dispute with id/);
  });

  it('persists a dispute through the mutation', async () => {
    const before = await execute<DisputesQueryData>(DISPUTES_QUERY, {
      filter: { stage: 'INTAKE' },
      pageSize: 1,
    });
    const target = before.disputes.nodes[0];

    await execute(SAVE_DISPUTE_MUTATION, {
      input: {
        id: target.id,
        stage: 'EVIDENCE',
        outcome: null,
        rationale: null,
        evidence: [],
        timeline: [],
      },
    });

    const after = await execute<DisputesQueryData>(DISPUTES_QUERY, {
      filter: { search: target.id },
      pageSize: 1,
    });
    expect(after.disputes.nodes[0].stage).toBe('EVIDENCE');
  });

  it('cancels an in flight query when the signal aborts', async () => {
    configureNetwork({ minLatency: 60, maxLatency: 60 });
    const controller = new AbortController();
    const pending = execute(CATALOGUE_QUERY, {}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow(/cancelled/i);
  });

  it('fails the whole request when the transport fails', async () => {
    configureNetwork({ failureRate: 1 });
    await expect(execute(CATALOGUE_QUERY, {})).rejects.toThrow(/Rights service/);
  });
});
