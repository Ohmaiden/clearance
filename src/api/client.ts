/**
 * A stand in for the network.
 *
 * Every call goes through `request`, which adds latency, honours an
 * AbortSignal, and can be told to fail. The point is that the UI is written
 * against a real asynchronous boundary, so loading, retry and cancellation are
 * exercised properly rather than being decorative.
 */

export class ApiError extends Error {
  readonly status: number;
  readonly retryable: boolean;

  constructor(message: string, status = 500, retryable = true) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryable = retryable;
  }
}

export class AbortedError extends Error {
  constructor() {
    super('Request cancelled');
    this.name = 'AbortedError';
  }
}

export interface NetworkSettings {
  /** Lower bound of simulated round trip time, in milliseconds. */
  minLatency: number;
  maxLatency: number;
  /** Probability between 0 and 1 that a request fails. */
  failureRate: number;
}

const settings: NetworkSettings = {
  minLatency: 220,
  maxLatency: 620,
  failureRate: 0,
};

export function configureNetwork(patch: Partial<NetworkSettings>): void {
  Object.assign(settings, patch);
}

export function networkSettings(): NetworkSettings {
  return { ...settings };
}

const FAILURES: Array<[number, string]> = [
  [503, 'Rights service is unavailable. The catalogue index is rebuilding.'],
  [504, 'Rights service timed out while reading the catalogue index.'],
  [500, 'Rights service returned an unexpected error.'],
];

let failureCursor = 0;

/**
 * Run a piece of work behind simulated network conditions.
 * `compute` is only called if the request is not cancelled and does not fail.
 */
export function request<T>(
  compute: () => T | Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  const spread = Math.max(0, settings.maxLatency - settings.minLatency);
  const latency = settings.minLatency + Math.random() * spread;

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AbortedError());
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);

      if (Math.random() < settings.failureRate) {
        const [status, message] = FAILURES[failureCursor % FAILURES.length];
        failureCursor += 1;
        reject(new ApiError(message, status));
        return;
      }

      // `compute` may be async, since the GraphQL executor returns a promise.
      // Route sync throws and rejected promises through the same handler.
      Promise.resolve()
        .then(compute)
        .then(resolve, (error: unknown) => {
          reject(
            error instanceof ApiError
              ? error
              : new ApiError((error as Error).message, 500, false),
          );
        });
    }, latency);

    function onAbort() {
      clearTimeout(timer);
      reject(new AbortedError());
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function isAborted(error: unknown): boolean {
  return error instanceof AbortedError;
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong while contacting the rights service.';
}
