import { useMemo, useState } from 'react';
import type { Dispute, DisputeOutcome, EvidenceItem } from '@/domain/types';
import {
  DISPUTE_OUTCOME_LABELS,
  DISPUTE_STAGES,
  DISPUTE_STAGE_LABELS,
} from '@/domain/types';
import {
  MINIMUM_EVIDENCE,
  MINIMUM_RATIONALE_LENGTH,
  advance,
  blockingReason,
  definitionFor,
  stageIndex,
} from '@/domain/workflow';
import { saveDispute } from '@/api/disputes';
import { describeError } from '@/api/client';
import { Drawer } from '@/components/Drawer';
import { PermissionButton } from '@/components/PermissionButton';
import { PriorityPill } from '@/components/StatusPill';
import { useSession } from '@/state/SessionContext';
import { useToasts } from '@/state/ToastContext';
import { formatDate, formatMoney, formatTime } from '@/lib';

const EVIDENCE_OPTIONS: Array<{ kind: EvidenceItem['kind']; label: string }> = [
  { kind: 'CONTRACT', label: 'Signed split sheet' },
  { kind: 'REGISTRATION', label: 'Society registration extract' },
  { kind: 'CORRESPONDENCE', label: 'Email thread with claimant' },
  { kind: 'STATEMENT', label: 'Royalty statement, last four quarters' },
];

const OUTCOMES = Object.keys(DISPUTE_OUTCOME_LABELS) as DisputeOutcome[];

export interface DisputeWizardProps {
  dispute: Dispute;
  onClose: () => void;
  onSaved: (dispute: Dispute) => void;
}

/**
 * The multi step workflow.
 *
 * The rules live in `domain/workflow.ts`, not here. This component's job is to
 * show the current step, let the operator do the one thing that step needs, and
 * explain in plain words why the next button is unavailable when it is.
 */
export function DisputeWizard({ dispute, onClose, onSaved }: DisputeWizardProps) {
  const { role, operator } = useSession();
  const { push } = useToasts();

  const [working, setWorking] = useState<Dispute>(dispute);
  const [outcome, setOutcome] = useState<DisputeOutcome | null>(dispute.outcome);
  const [rationale, setRationale] = useState(dispute.rationale ?? '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const definition = definitionFor(working.stage);
  const currentIndex = stageIndex(working.stage);

  const blocker = useMemo(
    () => blockingReason({ dispute: working, role, actor: operator, outcome, rationale }),
    [working, role, operator, outcome, rationale],
  );

  function addEvidence(option: (typeof EVIDENCE_OPTIONS)[number]) {
    setWorking((current) => ({
      ...current,
      evidence: [
        ...current.evidence,
        {
          id: `${current.id}-EVI${current.evidence.length + 1}`,
          kind: option.kind,
          label: option.label,
          addedBy: operator,
          addedAt: new Date().toISOString(),
        },
      ],
    }));
  }

  function removeEvidence(id: string) {
    setWorking((current) => ({
      ...current,
      evidence: current.evidence.filter((item) => item.id !== id),
    }));
  }

  async function moveForward() {
    const result = advance({ dispute: working, role, actor: operator, outcome, rationale });

    if (!result.ok) {
      push(result.reason, 'warning');
      return;
    }

    setSaving(true);
    setSaveError(null);

    try {
      const saved = await saveDispute(result.dispute);
      setWorking(saved);
      onSaved(saved);
      push(
        saved.stage === 'CLOSED'
          ? `${saved.id} closed. ${formatMoney(saved.withheldAmount)} released.`
          : `${saved.id} moved to ${DISPUTE_STAGE_LABELS[saved.stage].toLowerCase()}.`,
        'success',
      );
    } catch (error) {
      setSaveError(describeError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open
      title={`${working.id}: ${working.recordTitle}`}
      subtitle={
        <>
          {working.claimant} against {working.respondent} &middot;{' '}
          {formatMoney(working.withheldAmount)} withheld
        </>
      }
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
          <PermissionButton
            permission={definition.requires}
            blockedReason={blocker}
            showReason={false}
            className="btn btn--primary"
            onClick={moveForward}
          >
            {saving
              ? 'Saving...'
              : working.stage === 'RESOLUTION'
                ? 'Close dispute'
                : `Move to ${DISPUTE_STAGE_LABELS[DISPUTE_STAGES[Math.min(currentIndex + 1, DISPUTE_STAGES.length - 1)]].toLowerCase()}`}
          </PermissionButton>
        </>
      }
    >
      <ol className="stepper" aria-label="Dispute progress">
        {DISPUTE_STAGES.map((value, index) => {
          const state =
            index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
          return (
            <li
              className="stepper__item"
              key={value}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="stepper__marker" aria-hidden="true" />
              <span className="stepper__label">
                {DISPUTE_STAGE_LABELS[value]}
                <span className="sr-only">
                  {state === 'done'
                    ? ', complete'
                    : state === 'current'
                      ? ', current step'
                      : ', not started'}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <section className="section">
        <p className="eyebrow section__title">
          Step {currentIndex + 1} of {DISPUTE_STAGES.length}: {definition.title}
        </p>
        <p className="page-lede" style={{ marginTop: 0 }}>
          {definition.instruction}
        </p>
      </section>

      {working.stage === 'INTAKE' ? (
        <section className="section">
          <p className="eyebrow section__title">Claim details</p>
          <dl className="defs">
            <dt>Reason</dt>
            <dd>{working.reason}</dd>
            <dt>Priority</dt>
            <dd>
              <PriorityPill priority={working.priority} />
            </dd>
            <dt>Recording</dt>
            <dd>
              {working.recordTitle}
              <span className="table__secondary">
                {working.recordArtist} &middot;{' '}
                <span className="mono">{working.recordId}</span>
              </span>
            </dd>
            <dt>Opened</dt>
            <dd className="mono">{formatDate(working.openedAt)}</dd>
          </dl>
        </section>
      ) : null}

      {working.stage === 'EVIDENCE' || working.stage === 'REVIEW' ? (
        <section className="section">
          <p className="eyebrow section__title">
            Evidence ({working.evidence.length} of {MINIMUM_EVIDENCE} required)
          </p>

          {working.evidence.length === 0 ? (
            <p className="page-lede" style={{ marginTop: 0 }}>
              Nothing attached yet. Add the documents that settle who owns what.
            </p>
          ) : (
            <ul className="evidence-list">
              {working.evidence.map((item) => (
                <li className="evidence-item" key={item.id}>
                  <span>
                    {item.label}
                    <span className="table__secondary mono">{item.kind}</span>
                  </span>
                  {working.stage === 'EVIDENCE' ? (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => removeEvidence(item.id)}
                      aria-label={`Remove evidence: ${item.label}`}
                    >
                      Remove
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          {working.stage === 'EVIDENCE' ? (
            <div className="toolbar" style={{ marginTop: 'var(--space-4)' }}>
              {EVIDENCE_OPTIONS.map((option) => (
                <PermissionButton
                  key={option.label}
                  permission="dispute:add_evidence"
                  className="btn btn--sm"
                  showReason={false}
                  onClick={() => addEvidence(option)}
                >
                  Attach {option.label.toLowerCase()}
                </PermissionButton>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {working.stage === 'RESOLUTION' ? (
        <section className="section">
          <p className="eyebrow section__title">Outcome</p>

          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend className="sr-only">Choose a dispute outcome</legend>
            <div className="toolbar">
              {OUTCOMES.map((value) => (
                <label className="checkbox" key={value}>
                  <input
                    type="radio"
                    name="dispute-outcome"
                    value={value}
                    checked={outcome === value}
                    onChange={() => setOutcome(value)}
                  />
                  {DISPUTE_OUTCOME_LABELS[value]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field" style={{ marginTop: 'var(--space-4)' }}>
            <label className="field__label" htmlFor="dispute-rationale">
              Reasoning, at least {MINIMUM_RATIONALE_LENGTH} characters
            </label>
            <textarea
              id="dispute-rationale"
              className="textarea"
              value={rationale}
              onChange={(event) => setRationale(event.target.value)}
              aria-describedby="rationale-count"
              placeholder="Which document settled it, and what happens to the withheld royalties."
            />
            <span className="denied-note mono" id="rationale-count">
              {rationale.trim().length} of {MINIMUM_RATIONALE_LENGTH} characters
            </span>
          </div>
        </section>
      ) : null}

      {working.stage === 'CLOSED' ? (
        <section className="section">
          <p className="eyebrow section__title">Settled</p>
          <dl className="defs">
            <dt>Outcome</dt>
            <dd>{working.outcome ? DISPUTE_OUTCOME_LABELS[working.outcome] : 'Recorded'}</dd>
            <dt>Reasoning</dt>
            <dd>{working.rationale}</dd>
          </dl>
        </section>
      ) : null}

      {blocker ? (
        <p className="blocker" role="status">
          {blocker}
        </p>
      ) : null}

      {saveError ? (
        <p className="blocker" style={{ color: 'var(--bad)', borderColor: 'var(--bad)' }} role="alert">
          {saveError} The dispute was not moved. Try again.
        </p>
      ) : null}

      <section className="section">
        <p className="eyebrow section__title">History</p>
        <ul className="timeline">
          {working.timeline.map((event) => (
            <li className="timeline__item" key={event.id}>
              <span className="timeline__meta">
                {formatDate(event.at)} {formatTime(event.at)} &middot; {event.actor}
              </span>
              <br />
              {event.summary}
            </li>
          ))}
        </ul>
      </section>
    </Drawer>
  );
}
