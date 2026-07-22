import { paginationRange, rangeSummary } from '@/lib';
import type { PageSize } from '@/api/rights';
import { PAGE_SIZES } from '@/api/rights';

export interface PaginationProps {
  page: number;
  pageSize: PageSize;
  pageCount: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: PageSize) => void;
  itemNoun?: string;
}

/**
 * Paging controls with a live region.
 *
 * The summary line is announced whenever it changes, which is how a screen
 * reader user knows the page actually moved. Ellipses are rendered as static
 * text, never as focusable buttons that do nothing.
 */
export function Pagination({
  page,
  pageSize,
  pageCount,
  total,
  onPageChange,
  onPageSizeChange,
  itemNoun = 'records',
}: PaginationProps) {
  const { from, to } = rangeSummary(page, pageSize, total);
  const items = paginationRange(page, pageCount);

  return (
    <div className="pagination">
      <p className="pagination__summary" aria-live="polite">
        Showing <strong>{from}</strong> to <strong>{to}</strong> of{' '}
        <strong>{total.toLocaleString('en-GB')}</strong> {itemNoun}
      </p>

      <div className="pagination__controls">
        <label className="checkbox" htmlFor="page-size">
          Rows
          <select
            id="page-size"
            className="select"
            style={{ width: 'auto' }}
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value) as PageSize)}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <nav aria-label="Pagination">
          <ul className="pagination__pages" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            <li>
              <button
                type="button"
                className="page-btn"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </button>
            </li>
            {items.map((item, index) =>
              item === 'gap' ? (
                <li key={`gap-${index}`} className="page-ellipsis" aria-hidden="true">
                  &hellip;
                </li>
              ) : (
                <li key={item}>
                  <button
                    type="button"
                    className="page-btn"
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={`Page ${item}`}
                    onClick={() => onPageChange(item)}
                  >
                    {item}
                  </button>
                </li>
              ),
            )}
            <li>
              <button
                type="button"
                className="page-btn"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= pageCount}
              >
                Next
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
