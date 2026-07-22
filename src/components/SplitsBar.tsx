import type { Split } from '@/domain/types';
import { splitsAreBalanced, splitsTotal } from '@/domain/types';

/**
 * The signature element.
 *
 * Ownership of a recording is the thing this whole console exists to get right,
 * so it gets a dedicated visual: one segment per party, width proportional to
 * their share, coloured by role. Anything that does not total 100 percent is
 * called out in words as well as colour, because a silent rounding error in a
 * splits table is how royalties end up in the wrong account.
 */
export function SplitsBar({ splits, label }: { splits: Split[]; label?: string }) {
  const total = splitsTotal(splits);
  const balanced = splitsAreBalanced(splits);
  const description = splits
    .map((split) => `${split.party} ${split.percent} percent`)
    .join(', ');

  return (
    <div className="splits-cell">
      <div
        className="splits"
        role="img"
        aria-label={`${label ? `${label}. ` : ''}Ownership splits: ${description}. Total ${total} percent.`}
      >
        {splits.map((split, index) => (
          <span
            key={`${split.party}-${index}`}
            className={`splits__segment splits__segment--${split.role}`}
            style={{ width: `${(split.percent / Math.max(total, 100)) * 100}%` }}
          />
        ))}
      </div>
      <span className="splits-cell__total mono" data-balanced={balanced}>
        {balanced ? `${total}% allocated` : `${total}% allocated, unbalanced`}
      </span>
    </div>
  );
}

const ROLE_VARS: Record<Split['role'], string> = {
  Writer: 'var(--role-writer)',
  Publisher: 'var(--role-publisher)',
  Label: 'var(--role-label)',
  Performer: 'var(--role-performer)',
};

export function SplitsLegend({ splits }: { splits: Split[] }) {
  return (
    <ul className="splits-legend" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {splits.map((split, index) => (
        <li className="splits-legend__row" key={`${split.party}-${index}`}>
          <span
            className="splits-legend__swatch"
            style={{ background: ROLE_VARS[split.role] }}
            aria-hidden="true"
          />
          <span>
            {split.party}
            <span className="table__secondary">{split.role}</span>
          </span>
          <span className="splits-legend__percent">{split.percent}%</span>
        </li>
      ))}
    </ul>
  );
}
