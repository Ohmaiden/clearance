/** Small formatting helpers shared across the console. */

const NUMBER = new Intl.NumberFormat('en-GB');
const COMPACT = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const MONEY = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});
const DATE = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});
const TIME = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export const formatNumber = (value: number) => NUMBER.format(value);
export const formatCompact = (value: number) => COMPACT.format(value);
export const formatMoney = (value: number) => MONEY.format(value);
export const formatDate = (iso: string) => DATE.format(new Date(iso));
export const formatTime = (iso: string) => TIME.format(new Date(iso));

export const initials = (name: string) =>
  name
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

/** "Showing 26 to 50 of 4,812 records" for the pagination live region. */
export function rangeSummary(page: number, pageSize: number, total: number) {
  if (total === 0) return { from: 0, to: 0, total };
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return { from, to, total };
}

/**
 * Page numbers with gaps, so 200 pages never renders 200 buttons.
 * Returns numbers and 'gap' markers, always including first and last.
 */
export function paginationRange(
  current: number,
  pageCount: number,
  siblings = 1,
): Array<number | 'gap'> {
  const total = siblings * 2 + 5;
  if (pageCount <= total) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }

  const left = Math.max(current - siblings, 1);
  const right = Math.min(current + siblings, pageCount);
  const showLeftGap = left > 2;
  const showRightGap = right < pageCount - 1;

  const items: Array<number | 'gap'> = [1];
  if (showLeftGap) items.push('gap');
  for (let page = Math.max(2, left); page <= Math.min(pageCount - 1, right); page += 1) {
    items.push(page);
  }
  if (showRightGap) items.push('gap');
  items.push(pageCount);
  return items;
}
