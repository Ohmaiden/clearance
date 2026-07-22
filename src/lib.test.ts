import { describe, expect, it } from 'vitest';
import { initials, paginationRange, rangeSummary } from './lib';

describe('pagination helpers', () => {
  it('describes the visible slice', () => {
    expect(rangeSummary(3, 25, 4800)).toEqual({ from: 51, to: 75, total: 4800 });
  });

  it('caps the last page at the total', () => {
    expect(rangeSummary(4, 25, 76)).toEqual({ from: 76, to: 76, total: 76 });
  });

  it('reports zero for an empty result', () => {
    expect(rangeSummary(1, 25, 0)).toEqual({ from: 0, to: 0, total: 0 });
  });

  it('lists every page when there are few of them', () => {
    expect(paginationRange(1, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('collapses the middle with gaps on long ranges', () => {
    expect(paginationRange(50, 192)).toEqual([1, 'gap', 49, 50, 51, 'gap', 192]);
  });

  it('always keeps the first and last page reachable', () => {
    const range = paginationRange(2, 192);
    expect(range[0]).toBe(1);
    expect(range[range.length - 1]).toBe(192);
  });
});

describe('initials', () => {
  it('takes the first letter of up to two name parts', () => {
    expect(initials('H. Adeyemi')).toBe('HA');
    expect(initials('Ada')).toBe('A');
  });
});
