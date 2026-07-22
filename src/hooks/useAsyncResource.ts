/**
 * One hook for every remote read in the app.
 *
 * It tracks four things the UI genuinely needs to distinguish:
 *   loading    first fetch, nothing on screen yet, show skeletons
 *   refreshing a later fetch while old data is still displayed
 *   success    data is current
 *   error      the last attempt failed, offer a retry
 *
 * Keeping old rows visible during a refresh is the detail that stops a table
 * flashing empty every time someone types in the search box.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError, isAborted } from '@/api/client';

export type ResourceStatus = 'loading' | 'refreshing' | 'success' | 'error';

export interface Resource<T> {
  status: ResourceStatus;
  data: T | null;
  error: string | null;
  /** Number of times a retry has been requested. Useful in tests. */
  attempt: number;
  reload: () => void;
}

export function useAsyncResource<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ResourceStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  // Held in a ref so a new fetcher identity on every render does not retrigger
  // the effect. Only `deps` decides when to refetch. The ref is updated in an
  // effect rather than during render, because writing to a ref while rendering
  // is not safe under concurrent rendering.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const hasDataRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let live = true;

    setStatus(hasDataRef.current ? 'refreshing' : 'loading');
    setError(null);

    fetcherRef
      .current(controller.signal)
      .then((result) => {
        if (!live) return;
        hasDataRef.current = true;
        setData(result);
        setStatus('success');
      })
      .catch((cause: unknown) => {
        if (!live || isAborted(cause)) return;
        setError(describeError(cause));
        setStatus('error');
      });

    return () => {
      live = false;
      controller.abort();
    };
    // The deps array is spread from the caller, so the linter cannot verify it
    // statically. That is the point: this hook is generic over its query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  return { status, data, error, attempt, reload };
}
