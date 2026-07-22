import { describe, expect, it } from 'vitest';
import type { RightsRecord } from '@/domain/types';
import { generateRecords } from '@/data/generate';
import { DEFAULT_QUERY, queryRecords } from './rights';

const records: RightsRecord[] = generateRecords(400, 99);

describe('catalogue query engine', () => {
  it('generates the same dataset every run for a given seed', () => {
    const again = generateRecords(400, 99);
    expect(again[0].title).toBe(records[0].title);
    expect(again[399].isrc).toBe(records[399].isrc);
  });

  it('returns only one page of rows but the full total', () => {
    const page = queryRecords(records, { ...DEFAULT_QUERY, pageSize: 25, page: 1 });
    expect(page.items).toHaveLength(25);
    expect(page.total).toBe(400);
    expect(page.pageCount).toBe(16);
  });

  it('moves the window when the page changes', () => {
    const first = queryRecords(records, { ...DEFAULT_QUERY, pageSize: 10, page: 1 });
    const second = queryRecords(records, { ...DEFAULT_QUERY, pageSize: 10, page: 2 });
    expect(first.items[0].id).not.toBe(second.items[0].id);
    expect(second.page).toBe(2);
  });

  it('clamps a page number past the end back to the last page', () => {
    const page = queryRecords(records, { ...DEFAULT_QUERY, pageSize: 25, page: 9999 });
    expect(page.page).toBe(page.pageCount);
    expect(page.items.length).toBeGreaterThan(0);
  });

  it('filters by clearance status', () => {
    const page = queryRecords(records, { ...DEFAULT_QUERY, status: 'DISPUTED' });
    expect(page.total).toBeGreaterThan(0);
    expect(page.items.every((record) => record.status === 'DISPUTED')).toBe(true);
  });

  it('searches title, artist and identifiers case insensitively', () => {
    const target = records[7];
    const page = queryRecords(records, {
      ...DEFAULT_QUERY,
      search: target.isrc.toLowerCase(),
    });
    expect(page.items.map((record) => record.id)).toContain(target.id);
  });

  it('sorts ascending and descending on the same field', () => {
    const asc = queryRecords(records, {
      ...DEFAULT_QUERY,
      sortField: 'streams30d',
      sortDirection: 'asc',
    });
    const desc = queryRecords(records, {
      ...DEFAULT_QUERY,
      sortField: 'streams30d',
      sortDirection: 'desc',
    });
    expect(asc.items[0].streams30d).toBeLessThanOrEqual(asc.items[1].streams30d);
    expect(desc.items[0].streams30d).toBeGreaterThanOrEqual(desc.items[1].streams30d);
  });

  it('counts facets across the filtered set, not just the visible page', () => {
    const page = queryRecords(records, { ...DEFAULT_QUERY, pageSize: 10 });
    const totalled = Object.values(page.facets.byStatus).reduce((a, b) => a + b, 0);
    expect(totalled).toBe(400);
    expect(page.items).toHaveLength(10);
  });

  it('finds the deliberately unbalanced records', () => {
    const page = queryRecords(records, { ...DEFAULT_QUERY, unbalancedOnly: true });
    expect(page.total).toBeGreaterThan(0);
    expect(
      page.items.every(
        (record) => record.splits.reduce((sum, s) => sum + s.percent, 0) !== 100,
      ),
    ).toBe(true);
  });

  it('reports an empty result rather than throwing', () => {
    const page = queryRecords(records, { ...DEFAULT_QUERY, search: 'zzzzz-no-match' });
    expect(page.total).toBe(0);
    expect(page.items).toEqual([]);
    expect(page.pageCount).toBe(1);
  });
});
