import { Link } from 'react-router-dom';
import type { RightsRecord } from '@/domain/types';
import {
  RIGHT_TYPE_LABELS,
  TERRITORY_NAMES,
  splitsAreBalanced,
  splitsTotal,
} from '@/domain/types';
import { Drawer } from '@/components/Drawer';
import { StatusPill } from '@/components/StatusPill';
import { SplitsBar, SplitsLegend } from '@/components/SplitsBar';
import { PermissionButton } from '@/components/PermissionButton';
import { useToasts } from '@/state/ToastContext';
import { formatDate, formatNumber } from '@/lib';

export function RecordDrawer({
  record,
  onClose,
}: {
  record: RightsRecord | null;
  onClose: () => void;
}) {
  const { push } = useToasts();
  if (!record) return null;

  const balanced = splitsAreBalanced(record.splits);
  const total = splitsTotal(record.splits);

  return (
    <Drawer
      open
      title={record.title}
      subtitle={
        <>
          {record.artist} &middot; <span className="mono">{record.id}</span>
        </>
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
          <PermissionButton
            permission="record:edit_splits"
            className="btn btn--primary"
            showReason={false}
            onClick={() => {
              push(`Amendment draft opened for ${record.isrc}.`, 'info');
              onClose();
            }}
          >
            Amend splits
          </PermissionButton>
        </>
      }
    >
      <section className="section">
        <p className="eyebrow section__title">Registration</p>
        <dl className="defs">
          <dt>Clearance</dt>
          <dd>
            <StatusPill status={record.status} />
          </dd>

          <dt>Right type</dt>
          <dd>{RIGHT_TYPE_LABELS[record.rightType]}</dd>

          <dt>ISRC</dt>
          <dd className="mono">{record.isrc}</dd>

          <dt>ISWC</dt>
          <dd className="mono">{record.iswc}</dd>

          <dt>Label</dt>
          <dd>{record.label}</dd>

          <dt>Publisher</dt>
          <dd>{record.publisher}</dd>

          <dt>Effective</dt>
          <dd className="mono">
            {formatDate(record.effectiveFrom)} to{' '}
            {record.effectiveTo ? formatDate(record.effectiveTo) : 'open ended'}
          </dd>

          <dt>Streams, 30 days</dt>
          <dd className="mono">{formatNumber(record.streams30d)}</dd>
        </dl>
      </section>

      <section className="section">
        <p className="eyebrow section__title">Territories granted</p>
        <ul className="tag-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {record.territories.map((territory) => (
            <li className="tag" key={territory} title={TERRITORY_NAMES[territory]}>
              {territory}
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <p className="eyebrow section__title">Ownership splits</p>
        <SplitsBar splits={record.splits} label={record.title} />
        <SplitsLegend splits={record.splits} />

        {!balanced ? (
          <p className="blocker" style={{ marginTop: 'var(--space-4)' }} role="status">
            Shares total {total} percent. Payments on this recording are held until the
            registered splits add up to exactly 100.
          </p>
        ) : null}
      </section>

      {record.disputeId ? (
        <section className="section">
          <p className="eyebrow section__title">Open dispute</p>
          <p className="page-lede" style={{ marginTop: 0 }}>
            Ownership of this recording is contested under{' '}
            <span className="mono">{record.disputeId}</span>.
          </p>
          <Link className="btn btn--sm" to={`/disputes?focus=${record.disputeId}`}>
            Open the dispute
          </Link>
        </section>
      ) : null}
    </Drawer>
  );
}
