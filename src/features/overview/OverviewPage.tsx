import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_QUERY, fetchCatalogue } from '@/api/rights';
import { DEFAULT_DISPUTE_QUERY, fetchDisputes } from '@/api/disputes';
import { CLEARANCE_STATUSES, CLEARANCE_STATUS_LABELS, DISPUTE_STAGES, DISPUTE_STAGE_LABELS } from '@/domain/types';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { useActivityStream } from '@/hooks/useActivityStream';
import { ErrorState, Skeleton } from '@/components/States';
import { formatMoney, formatNumber, formatTime } from '@/lib';

const STATUS_COLOURS: Record<string, string> = {
  CLEARED: 'var(--status-cleared)',
  PENDING: 'var(--status-pending)',
  RESTRICTED: 'var(--status-restricted)',
  EXPIRED: 'var(--status-expired)',
  DISPUTED: 'var(--status-disputed)',
};

export function OverviewPage() {
  const [paused, setPaused] = useState(false);
  const { events, received } = useActivityStream(24, paused);

  const catalogueFetcher = useCallback(
    (signal: AbortSignal) =>
      fetchCatalogue({ ...DEFAULT_QUERY, pageSize: 10 }, signal),
    [],
  );
  const disputeFetcher = useCallback(
    (signal: AbortSignal) => fetchDisputes(DEFAULT_DISPUTE_QUERY, signal),
    [],
  );

  const catalogue = useAsyncResource(catalogueFetcher, []);
  const disputes = useAsyncResource(disputeFetcher, []);

  const disputeList = disputes.data;
  const facets = catalogue.data?.facets;
  const total = catalogue.data?.total ?? 0;

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Overview</h1>
        <p className="page-lede">
          Where the catalogue stands right now, and what changed while you were away.
        </p>
      </div>

      <div className="kpi-grid">
        <Kpi
          label="Recordings under management"
          value={catalogue.data ? formatNumber(total) : null}
          note="Across ten territories"
        />
        <Kpi
          label="Cleared for exploitation"
          value={
            catalogue.data && facets
              ? `${Math.round((facets.byStatus.CLEARED / Math.max(total, 1)) * 100)}%`
              : null
          }
          note={facets ? `${formatNumber(facets.byStatus.CLEARED)} recordings` : ''}
        />
        <Kpi
          label="Royalties withheld"
          value={disputes.data ? formatMoney(disputes.data.totalWithheld) : null}
          note={disputes.data ? `${formatNumber(disputes.data.total)} open disputes` : ''}
        />
        <Kpi
          label="Splits that do not total 100"
          value={facets ? formatNumber(facets.unbalanced) : null}
          note="Payment blocked until corrected"
        />
      </div>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel__head">
            <h2 className="panel__title">Clearance status</h2>
            <Link className="btn btn--ghost btn--sm" to="/catalogue">
              Open the catalogue
            </Link>
          </div>
          <div className="panel__body">
            {catalogue.status === 'error' && !catalogue.data ? (
              <ErrorState
                title="Status breakdown unavailable"
                message={catalogue.error ?? 'The catalogue index did not respond.'}
                onRetry={catalogue.reload}
              />
            ) : !facets ? (
              <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
                {CLEARANCE_STATUSES.map((status) => (
                  <Skeleton key={status} height={14} />
                ))}
              </div>
            ) : (
              CLEARANCE_STATUSES.map((status) => {
                const count = facets.byStatus[status];
                const share = (count / Math.max(total, 1)) * 100;
                return (
                  <div className="bar-row" key={status}>
                    <span>{CLEARANCE_STATUS_LABELS[status]}</span>
                    <span className="bar-track">
                      <span
                        className="bar-fill"
                        style={{ width: `${share}%`, background: STATUS_COLOURS[status] }}
                      />
                    </span>
                    <span className="bar-value">{formatNumber(count)}</span>
                  </div>
                );
              })
            )}

            <div className="section">
              <p className="eyebrow section__title">Disputes by stage</p>
              {disputeList
                ? DISPUTE_STAGES.map((stage) => {
                    const count = disputeList.byStage[stage];
                    const max = Math.max(
                      ...DISPUTE_STAGES.map((s) => disputeList.byStage[s]),
                      1,
                    );
                    return (
                      <div className="bar-row" key={stage}>
                        <span>{DISPUTE_STAGE_LABELS[stage]}</span>
                        <span className="bar-track">
                          <span
                            className="bar-fill"
                            style={{
                              width: `${(count / max) * 100}%`,
                              background: 'var(--accent)',
                            }}
                          />
                        </span>
                        <span className="bar-value">{formatNumber(count)}</span>
                      </div>
                    );
                  })
                : DISPUTE_STAGES.map((stage) => <Skeleton key={stage} height={14} />)}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2 className="panel__title">Live operations feed</h2>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setPaused((value) => !value)}
              aria-pressed={paused}
            >
              {paused ? 'Resume feed' : 'Pause feed'}
            </button>
          </div>
          <div className="panel__body">
            <p className="page-lede" style={{ marginTop: 0 }}>
              {received === 0
                ? 'Waiting for the first event.'
                : `${formatNumber(received)} events received this session. Showing the newest 24.`}
            </p>

            <ul className="feed" aria-live="polite" aria-label="Live operations events">
              {events.map((event) => (
                <li className="feed__item" key={event.id}>
                  <span className="feed__time">{formatTime(event.at)}</span>
                  <span>
                    <span className={`feed__kind feed__kind--${event.kind}`}>
                      {event.kind.replace('_', ' ')}
                    </span>
                    {event.message}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: string | null;
  note: string;
}) {
  return (
    <div className="kpi">
      <span className="eyebrow">{label}</span>
      {value === null ? (
        <span style={{ display: 'block', marginTop: 'var(--space-3)' }}>
          <Skeleton width="60%" height={26} />
        </span>
      ) : (
        <span className="kpi__value">{value}</span>
      )}
      <span className="kpi__note">{note}</span>
    </div>
  );
}
