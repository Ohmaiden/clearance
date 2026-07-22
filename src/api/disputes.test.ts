import { describe, expect, it } from 'vitest';
import type { Dispute, DisputePriority, DisputeStage } from '@/domain/types';
import { DEFAULT_DISPUTE_QUERY, queryDisputes } from './disputes';

const PRIORITIES: DisputePriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const STAGES: DisputeStage[] = ['INTAKE', 'EVIDENCE', 'REVIEW', 'RESOLUTION', 'CLOSED'];

function makeDisputes(count: number): Dispute[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `DSP-${String(index + 1).padStart(4, '0')}`,
    recordId: `RC-${String(index + 1).padStart(5, '0')}`,
    recordTitle: `Recording ${index + 1}`,
    recordArtist: 'Ada Mbeki',
    claimant: 'Redwing Publishing',
    respondent: 'Northline Records',
    reason: 'Writer share claimed by a second publisher',
    priority: PRIORITIES[index % PRIORITIES.length],
    stage: STAGES[index % STAGES.length],
    openedAt: '2026-01-14',
    withheldAmount: 1000,
    evidence: [],
    timeline: [],
    outcome: null,
    rationale: null,
  }));
}

const disputes = makeDisputes(120);

describe('dispute queue query', () => {
  it('returns one page of rows but the full total', () => {
    const list = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, pageSize: 25 });
    expect(list.items).toHaveLength(25);
    expect(list.total).toBe(120);
    expect(list.pageCount).toBe(5);
  });

  it('moves the window when the page changes', () => {
    const first = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, pageSize: 10 });
    const second = queryDisputes(disputes, {
      ...DEFAULT_DISPUTE_QUERY,
      pageSize: 10,
      page: 2,
    });
    expect(first.items[0].id).not.toBe(second.items[0].id);
  });

  it('clamps a page past the end back to the last one', () => {
    const list = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, page: 400 });
    expect(list.page).toBe(list.pageCount);
    expect(list.items.length).toBeGreaterThan(0);
  });

  it('orders the most urgent claims first', () => {
    const list = queryDisputes(disputes, DEFAULT_DISPUTE_QUERY);
    expect(list.items[0].priority).toBe('CRITICAL');
  });

  it('counts every stage across the whole queue, not the visible page', () => {
    const list = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, pageSize: 10 });
    const summed = Object.values(list.byStage).reduce((a, b) => a + b, 0);
    expect(summed).toBe(120);
    expect(list.items).toHaveLength(10);
  });

  it('sums withheld royalties across the filtered set, not the page', () => {
    const list = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, pageSize: 10 });
    expect(list.totalWithheld).toBe(120_000);
  });

  it('filters by stage', () => {
    const list = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, stage: 'REVIEW' });
    expect(list.items.every((dispute) => dispute.stage === 'REVIEW')).toBe(true);
    expect(list.total).toBe(24);
  });

  it('searches by dispute id and recording title', () => {
    const byId = queryDisputes(disputes, { ...DEFAULT_DISPUTE_QUERY, search: 'dsp-0007' });
    expect(byId.items[0].id).toBe('DSP-0007');

    const byTitle = queryDisputes(disputes, {
      ...DEFAULT_DISPUTE_QUERY,
      search: 'Recording 42',
    });
    expect(byTitle.total).toBe(1);
  });

  it('returns an empty page rather than throwing when nothing matches', () => {
    const list = queryDisputes(disputes, {
      ...DEFAULT_DISPUTE_QUERY,
      search: 'no-such-dispute',
    });
    expect(list.total).toBe(0);
    expect(list.items).toEqual([]);
    expect(list.pageCount).toBe(1);
  });
});
