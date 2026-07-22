import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Dispute, DisputeStage } from '@/domain/types';
import { DISPUTE_STAGES, DISPUTE_STAGE_LABELS } from '@/domain/types';
import type { DisputeQuery } from '@/api/disputes';
import { DEFAULT_DISPUTE_QUERY, fetchDisputes } from '@/api/disputes';
import type { PageSize } from '@/api/rights';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/States';
import { Pagination } from '@/components/Pagination';
import { PriorityPill } from '@/components/StatusPill';
import { formatDate, formatMoney, formatNumber } from '@/lib';
import { DisputeWizard } from './DisputeWizard';

export function DisputesPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState<DisputeQuery>(DEFAULT_DISPUTE_QUERY);
  const [active, setActive] = useState<Dispute | null>(null);

  const debouncedSearch = useDebouncedValue(query.search, 300);

  const fetcher = useCallback(
    (signal: AbortSignal) =>
      fetchDisputes({ ...query, search: debouncedSearch }, signal),
    [query, debouncedSearch],
  );

  const resource = useAsyncResource(fetcher, [
    query.stage,
    debouncedSearch,
    query.page,
    query.pageSize,
  ]);

  // Changing a filter always returns to page one.
  const patch = useCallback((changes: Partial<DisputeQuery>) => {
    setQuery((current) => ({ ...current, page: 1, ...changes }));
  }, []);
  const list = resource.data;

  // Deep link support: /disputes?focus=DSP-0007 opens that dispute directly,
  // which is what the catalogue drawer links to.
  //
  // This adjusts state during render rather than in an effect. React documents
  // that as the preferred shape when state needs to follow a prop or a URL: an
  // effect would render once with the wrong value, then again with the right
  // one. `resolvedFocus` makes it run once per focus id, not on every render.
  const focusId = params.get('focus');
  const [resolvedFocus, setResolvedFocus] = useState<string | null>(null);

  if (focusId && focusId !== resolvedFocus && list) {
    setResolvedFocus(focusId);
    const found = list.items.find((dispute) => dispute.id === focusId);
    if (found) setActive(found);
  }

  const closeWizard = useCallback(() => {
    setActive(null);
    if (params.has('focus')) {
      params.delete('focus');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const onSaved = useCallback(
    (updated: Dispute) => {
      // Keep the open drawer on the dispute the operator is working on, even
      // if the stage change pushes it out of the current filter, then refresh
      // the queue behind it.
      setActive(updated);
      resource.reload();
    },
    [resource],
  );

  const isFirstLoad = resource.status === 'loading' && list === null;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Disputes</h1>
        <p className="page-lede">
          Ownership claims that stop royalties being paid out. Each one runs through
          intake, evidence, review and resolution, and cannot skip a step.
        </p>
      </div>

      <section className="panel" aria-label="Dispute queue">
        <div className="filters" style={{ gridTemplateColumns: 'minmax(220px, 1.4fr) minmax(160px, 1fr) auto' }}>
          <div className="field">
            <label className="field__label" htmlFor="dispute-search">
              Search
            </label>
            <input
              id="dispute-search"
              className="input"
              type="search"
              placeholder="Dispute id, recording, claimant"
              value={query.search}
              onChange={(event) => patch({ search: event.target.value })}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="dispute-stage">
              Stage
            </label>
            <select
              id="dispute-stage"
              className="select"
              value={query.stage}
              onChange={(event) =>
                patch({ stage: event.target.value as DisputeStage | 'ALL' })
              }
            >
              <option value="ALL">All stages</option>
              {DISPUTE_STAGES.map((value) => (
                <option key={value} value={value}>
                  {DISPUTE_STAGE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <p className="pagination__summary" style={{ alignSelf: 'center' }}>
            {list ? `${formatMoney(list.totalWithheld)} withheld across ${formatNumber(list.total)} disputes` : ' '}
          </p>
        </div>

        {list ? (
          <div className="facets" aria-label="Disputes by stage">
            {DISPUTE_STAGES.map((value) => (
              <span className="facet" key={value}>
                {DISPUTE_STAGE_LABELS[value]}
                <span className="facet__value">{formatNumber(list.byStage[value])}</span>
              </span>
            ))}
          </div>
        ) : null}

        {resource.status === 'error' && list === null ? (
          <ErrorState
            message={resource.error ?? 'The dispute queue could not be read.'}
            onRetry={resource.reload}
          />
        ) : (
          <div className="table-wrap" data-refreshing={resource.status === 'refreshing'}>
            <table className="table">
              <caption className="sr-only">
                Open disputes, highest priority first.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Dispute</th>
                  <th scope="col">Recording</th>
                  <th scope="col">Claim</th>
                  <th scope="col">Stage</th>
                  <th scope="col" className="table__numeric">
                    Withheld
                  </th>
                  <th scope="col" className="table__numeric">
                    Opened
                  </th>
                </tr>
              </thead>

              {isFirstLoad ? (
                <TableSkeleton rows={6} columns={6} />
              ) : (
                <tbody>
                  {list?.items.map((dispute) => (
                    <tr key={dispute.id}>
                      <td>
                        <button
                          type="button"
                          className="row-button"
                          onClick={() => setActive(dispute)}
                        >
                          <span className="table__primary mono">{dispute.id}</span>
                          <span className="table__secondary">
                            <PriorityPill priority={dispute.priority} />
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className="table__primary">{dispute.recordTitle}</span>
                        <span className="table__secondary">{dispute.recordArtist}</span>
                      </td>
                      <td>
                        <span className="table__primary" style={{ fontWeight: 400 }}>
                          {dispute.reason}
                        </span>
                        <span className="table__secondary">
                          {dispute.claimant} against {dispute.respondent}
                        </span>
                      </td>
                      <td>
                        <span className="table__primary">
                          {DISPUTE_STAGE_LABELS[dispute.stage]}
                        </span>
                        <span className="table__secondary">
                          {dispute.evidence.length} evidence item
                          {dispute.evidence.length === 1 ? '' : 's'}
                        </span>
                      </td>
                      <td className="table__numeric">{formatMoney(dispute.withheldAmount)}</td>
                      <td className="table__numeric">{formatDate(dispute.openedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
        )}

        {list && list.total > 0 ? (
          <Pagination
            page={list.page}
            pageSize={list.pageSize}
            pageCount={list.pageCount}
            total={list.total}
            onPageChange={(next) => setQuery((current) => ({ ...current, page: next }))}
            onPageSizeChange={(size: PageSize) => patch({ pageSize: size })}
            itemNoun="disputes"
          />
        ) : null}

        {list && list.total === 0 ? (
          <EmptyState
            title="Nothing in this part of the queue"
            message="No disputes match the current stage and search. Clear the search to see the full queue."
            action={
              <button
                type="button"
                className="btn"
                onClick={() => setQuery(DEFAULT_DISPUTE_QUERY)}
              >
                Reset filters
              </button>
            }
          />
        ) : null}
      </section>

      {active ? (
        <DisputeWizard dispute={active} onClose={closeWizard} onSaved={onSaved} />
      ) : null}
    </>
  );
}
