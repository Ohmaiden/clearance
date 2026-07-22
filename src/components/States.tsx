import type { ReactNode } from 'react';

/** Grey shimmer placeholder sized to the content it stands in for. */
export function Skeleton({ width = '100%', height = 12 }: { width?: string; height?: number }) {
  return <span className="skeleton" style={{ width, height }} />;
}

/**
 * Skeleton rows that match the real table's column count, so the layout does
 * not jump when data arrives.
 */
export function TableSkeleton({ rows = 8, columns = 6 }: { rows?: number; columns?: number }) {
  const widths = ['70%', '52%', '84%', '46%', '60%', '38%'];
  return (
    <tbody aria-hidden="true">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr key={rowIndex}>
          {Array.from({ length: columns }, (_, colIndex) => (
            <td key={colIndex}>
              <Skeleton width={widths[(rowIndex + colIndex) % widths.length]} />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  detail?: string;
}

/**
 * Errors say what happened and what to do next. No apology, no shrug.
 */
export function ErrorState({ title = 'Could not load this view', message, onRetry, detail }: ErrorStateProps) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">{title}</p>
      <p className="state__body">{message}</p>
      {detail ? <p className="state__code">{detail}</p> : null}
      {onRetry ? (
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      <p className="state__body">{message}</p>
      {action}
    </div>
  );
}
