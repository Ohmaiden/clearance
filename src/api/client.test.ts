import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, configureNetwork, isAborted, request } from './client';

afterEach(() => {
  configureNetwork({ minLatency: 220, maxLatency: 620, failureRate: 0 });
  vi.restoreAllMocks();
});

describe('simulated network client', () => {
  it('resolves with the computed value', async () => {
    configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 0 });
    await expect(request(() => 42)).resolves.toBe(42);
  });

  it('rejects with an ApiError when the failure rate is 1', async () => {
    configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 1 });
    await expect(request(() => 42)).rejects.toBeInstanceOf(ApiError);
  });

  it('never runs the work when the request fails', async () => {
    configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 1 });
    const work = vi.fn(() => 1);
    await request(work).catch(() => undefined);
    expect(work).not.toHaveBeenCalled();
  });

  it('rejects immediately when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(request(() => 1, controller.signal)).rejects.toSatisfy(isAborted);
  });

  it('cancels an in flight request when the signal aborts', async () => {
    configureNetwork({ minLatency: 50, maxLatency: 50, failureRate: 0 });
    const controller = new AbortController();
    const pending = request(() => 'done', controller.signal);
    controller.abort();
    await expect(pending).rejects.toSatisfy(isAborted);
  });
});
