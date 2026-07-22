import { useCallback, useMemo, useState } from 'react';
import type { CatalogueQuery, PageSize, SortField } from '@/api/rights';
import { DEFAULT_QUERY, fetchCatalogue } from '@/api/rights';
import type { ClearanceStatus, RightType, RightsRecord, Territory } from '@/domain/types';
import {
  CLEARANCE_STATUSES,
  CLEARANCE_STATUS_LABELS,
  RIGHT_TYPES,
  RIGHT_TYPE_LABELS,
  TERRITORIES,
  TERRITORY_NAMES,
} from '@/domain/types';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { SplitsBar } from '@/components/SplitsBar';
import { PermissionButton } from '@/components/PermissionButton';
import { useToasts } from '@/state/ToastContext';
import { formatCompact, formatDate, formatNumber } from '@/lib';
import { RecordDrawer } from './RecordDrawer';

const COLUMNS: Array<{ field: SortField | null; label: string; numeric?: boolean }> = [
  { field: 'title', label: 'Recording' },
  { field: null, label: 'Identifiers' },
  { field: 'status', label: 'Clearance' },
  { field: null, label: 'Ownership splits' },
  { field: 'streams30d', label: 'Streams, 30 days', numeric: true },
  { field: 'lastReviewedAt', label: 'Last reviewed', numeric: true },
];

export function CataloguePage() {
  const [query, setQuery] = useState<CatalogueQuery>(DEFAULT_QUERY);
  const [selected, setSelected] = useState<RightsRecord | null>(null);
  const { push } = useToasts();

  // Typing updates the input immediately but only fires a request once the
  // person stops, so 12 keystrokes cost 1 round trip instead of 12.
  const debouncedSearch = useDebouncedValue(query.search, 320);

  const effectiveQuery = useMemo<CatalogueQuery>(
    () => ({ ...query, search: debouncedSearch }),
    [query, debouncedSearch],
  );

  const fetcher = useCallback(
    (signal: AbortSignal) => fetchCatalogue(effectiveQuery, signal),
    [effectiveQuery],
  );

  const resource = useAsyncResource(fetcher, [
    debouncedSearch,
    query.status,
    query.rightType,
    query.territory,
    query.unbalancedOnly,
    query.sortField,
    query.sortDirection,
    query.page,
    query.pageSize,
  ]);

  const patch = useCallback((changes: Partial<CatalogueQuery>) => {
    // Any filter change resets to page 1. Staying on page 12 of a set that now
    // has 3 pages is the classic table bug.
    setQuery((current) => ({ ...current, page: 1, ...changes }));
  }, []);

  const toggleSort = useCallback((field: SortField) => {
    setQuery((current) => ({
      ...current,
      page: 1,
      sortField: field,
      sortDirection:
        current.sortField === field && current.sortDirection === 'desc' ? 'asc' : 'desc',
    }));
  }, []);

  const page = resource.data;
  const isFirstLoad = resource.status === 'loading' && page === null;
  const showError = resource.status === 'error' && page === null;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Catalogue</h1>
        <p className="page-lede">
          Every recording the rights team is responsible for. Filter down to a problem
          set, then open a record to check who owns what and whether the shares add up.
        </p>
      </div>

      <section className="panel" aria-label="Rights catalogue">
        <div className="filters">
          <div className="field">
            <label className="field__label" htmlFor="catalogue-search">
              Search
            </label>
            <input
              id="catalogue-search"
              className="input"
              type="search"
              placeholder="Title, artist, ISRC, label"
              value={query.search}
              onChange={(event) => patch({ search: event.target.value })}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="filter-status">
              Clearance
            </label>
            <select
              id="filter-status"
              className="select"
              value={query.status}
              onChange={(event) =>
                patch({ status: event.target.value as ClearanceStatus | 'ALL' })
              }
            >
              <option value="ALL">All statuses</option>
              {CLEARANCE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {CLEARANCE_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="filter-type">
              Right type
            </label>
            <select
              id="filter-type"
              className="select"
              value={query.rightType}
              onChange={(event) =>
                patch({ rightType: event.target.value as RightType | 'ALL' })
              }
            >
              <option value="ALL">All types</option>
              {RIGHT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {RIGHT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="filter-territory">
              Territory
            </label>
            <select
              id="filter-territory"
              className="select"
              value={query.territory}
              onChange={(event) =>
                patch({ territory: event.target.value as Territory | 'ALL' })
              }
            >
              <option value="ALL">All territories</option>
              {TERRITORIES.map((territory) => (
                <option key={territory} value={territory}>
                  {TERRITORY_NAMES[territory]}
                </option>
              ))}
            </select>
          </div>

          <label className="checkbox" htmlFor="filter-unbalanced">
            <input
              id="filter-unbalanced"
              type="checkbox"
              checked={query.unbalancedOnly}
              onChange={(event) => patch({ unbalancedOnly: event.target.checked })}
            />
            Unbalanced splits only
          </label>
        </div>

        {page ? (
          <div className="facets" aria-label="Counts across the filtered set">
            <span className="facet">
              Matching <span className="facet__value">{formatNumber(page.total)}</span>
            </span>
            {CLEARANCE_STATUSES.map((status) => (
              <span className="facet" key={status}>
                {CLEARANCE_STATUS_LABELS[status]}
                <span className="facet__value">
                  {formatNumber(page.facets.byStatus[status])}
                </span>
              </span>
            ))}
            <span className="facet">
              Unbalanced
              <span className="facet__value">{formatNumber(page.facets.unbalanced)}</span>
            </span>
          </div>
        ) : null}

        {showError ? (
          <ErrorState
            message={resource.error ?? 'The catalogue could not be read.'}
            detail="Turn off the flaky connection switch in the header to stop the simulated failures."
            onRetry={resource.reload}
          />
        ) : (
          <>
            <div className="table-wrap" data-refreshing={resource.status === 'refreshing'}>
              <table className="table">
                <caption className="sr-only">
                  Rights catalogue, sorted by {query.sortField} in{' '}
                  {query.sortDirection === 'asc' ? 'ascending' : 'descending'} order.
                </caption>
                <thead>
                  <tr>
                    {COLUMNS.map((column) => {
                      const active = column.field === query.sortField;
                      const sortValue = !column.field
                        ? undefined
                        : active
                          ? query.sortDirection === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none';

                      return (
                        <th
                          key={column.label}
                          scope="col"
                          aria-sort={sortValue}
                          className={column.numeric ? 'table__numeric' : undefined}
                        >
                          {column.field ? (
                            <button
                              type="button"
                              className="table__sort"
                              onClick={() => toggleSort(column.field as SortField)}
                            >
                              {column.label}
                              <span className="table__sort-arrow" aria-hidden="true">
                                {active ? (query.sortDirection === 'asc' ? '▲' : '▼') : '↕'}
                              </span>
                            </button>
                          ) : (
                            column.label
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                {isFirstLoad ? (
                  <TableSkeleton rows={8} columns={COLUMNS.length} />
                ) : (
                  <tbody>
                    {page?.items.map((record) => (
                      <tr key={record.id} data-selected={selected?.id === record.id}>
                        <td>
                          <button
                            type="button"
                            className="row-button"
                            onClick={() => setSelected(record)}
                          >
                            <span className="table__primary">{record.title}</span>
                            <span className="table__secondary">{record.artist}</span>
                          </button>
                        </td>
                        <td>
                          <span className="table__primary mono">{record.isrc}</span>
                          <span className="table__secondary mono">{record.iswc}</span>
                        </td>
                        <td>
                          <StatusPill status={record.status} />
                          <span className="table__secondary">
                            {RIGHT_TYPE_LABELS[record.rightType]}
                          </span>
                        </td>
                        <td>
                          <SplitsBar splits={record.splits} label={record.title} />
                        </td>
                        <td className="table__numeric">{formatCompact(record.streams30d)}</td>
                        <td className="table__numeric">{formatDate(record.lastReviewedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>
            </div>

            {page && page.total === 0 ? (
              <EmptyState
                title="No recordings match those filters"
                message="Widen the search or clear a filter. The catalogue holds 4,800 recordings in total."
                action={
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setQuery(DEFAULT_QUERY)}
                  >
                    Clear all filters
                  </button>
                }
              />
            ) : null}

            {resource.status === 'error' && page ? (
              <div className="state state--error" role="alert">
                <p className="state__body">
                  {resource.error} Showing the last results that loaded.
                </p>
                <button type="button" className="btn btn--sm" onClick={resource.reload}>
                  Try again
                </button>
              </div>
            ) : null}

            {page ? (
              <Pagination
                page={page.page}
                pageSize={page.pageSize}
                pageCount={page.pageCount}
                total={page.total}
                onPageChange={(next) => setQuery((current) => ({ ...current, page: next }))}
                onPageSizeChange={(size: PageSize) => patch({ pageSize: size })}
              />
            ) : null}
          </>
        )}
      </section>

      <div className="toolbar" style={{ marginTop: 'var(--space-4)' }}>
        <PermissionButton
          permission="catalogue:export"
          className="btn"
          onClick={() =>
            push(`Export queued for ${formatNumber(page?.total ?? 0)} records.`, 'success')
          }
        >
          Export filtered set
        </PermissionButton>
      </div>

      <RecordDrawer record={selected} onClose={() => setSelected(null)} />
    </>
  );
}
