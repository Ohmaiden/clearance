/**
 * The GraphQL transport.
 *
 * graphql-js parses and validates every document against the schema, then
 * executes it. Validation is the part worth noticing: a query asking for a
 * field that does not exist fails here, before any resolver runs, with the same
 * message a server would send back.
 *
 * Execution is wrapped in the simulated network, so GraphQL calls carry the
 * same latency, cancellation and failure behaviour as everything else.
 */

import { buildSchema, graphql } from 'graphql';
import type { GraphQLFormattedError } from 'graphql';
import { ApiError, request } from '../client';
import { typeDefs } from './schema';
import { rootValue } from './resolvers';

// Built once at module load. A malformed schema fails immediately rather than
// on the first query.
export const schema = buildSchema(typeDefs);

/**
 * GraphQL has two failure shapes and they need different handling:
 *
 *   transport failure  the request never landed
 *   errors array       the request landed and the service refused it
 *
 * The second is the one people miss. A GraphQL server answers 200 OK with an
 * `errors` array, so treating a 200 as success silently renders an empty table.
 */
export class GraphQLRequestError extends ApiError {
  readonly errors: readonly GraphQLFormattedError[];

  constructor(errors: readonly GraphQLFormattedError[]) {
    const summary = errors.map((error) => error.message).join('; ');
    super(summary || 'The rights service rejected the query.', 200, false);
    this.name = 'GraphQLRequestError';
    this.errors = errors;
  }
}

export interface GraphQLOptions {
  signal?: AbortSignal;
  /**
   * When true, a response carrying both data and errors resolves with the data
   * rather than throwing. GraphQL can legitimately return a partial result, and
   * a screen showing most of its content beats one showing none of it.
   */
  allowPartial?: boolean;
}

export async function execute<T>(
  document: string,
  variables: Record<string, unknown> = {},
  options: GraphQLOptions = {},
): Promise<T> {
  const result = await request(
    () => graphql({ schema, source: document, rootValue, variableValues: variables }),
    options.signal,
  );

  const errors = result.errors?.map((error) => error.toJSON()) ?? [];

  if (errors.length > 0 && !(options.allowPartial && result.data)) {
    throw new GraphQLRequestError(errors);
  }

  if (!result.data) {
    throw new ApiError('The rights service returned no data.', 500, true);
  }

  return result.data as T;
}
