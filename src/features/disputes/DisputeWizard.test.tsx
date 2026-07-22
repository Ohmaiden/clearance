import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Dispute } from '@/domain/types';
import { configureNetwork } from '@/api/client';
import { resetStore } from '@/data/store';
import { renderApp } from '@/test/render';
import { DisputeWizard } from './DisputeWizard';

beforeEach(() => {
  resetStore();
  configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 0 });
});

function makeDispute(overrides: Partial<Dispute> = {}): Dispute {
  return {
    id: 'DSP-0001',
    recordId: 'RC-00001',
    recordTitle: 'Paper Harbour',
    recordArtist: 'Ada Mbeki',
    claimant: 'Redwing Publishing',
    respondent: 'Northline Records',
    reason: 'Writer share claimed by a second publisher',
    priority: 'HIGH',
    stage: 'INTAKE',
    openedAt: '2026-01-14',
    withheldAmount: 12_400,
    evidence: [],
    timeline: [],
    outcome: null,
    rationale: null,
    ...overrides,
  };
}

describe('DisputeWizard', () => {
  it('marks the current step for assistive technology', () => {
    renderApp(
      <DisputeWizard dispute={makeDispute({ stage: 'REVIEW' })} onClose={vi.fn()} onSaved={vi.fn()} />,
    );

    const current = screen.getByRole('listitem', { current: 'step' });
    expect(current).toHaveTextContent('Review');
  });

  it('will not leave the evidence step without enough documents', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    renderApp(
      <DisputeWizard dispute={makeDispute({ stage: 'EVIDENCE' })} onClose={vi.fn()} onSaved={onSaved} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Attach 2 more documents');

    const nextButton = screen.getByRole('button', { name: /Move to review/i });
    await user.click(nextButton);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('unblocks once two documents are attached, then advances', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    renderApp(
      <DisputeWizard dispute={makeDispute({ stage: 'EVIDENCE' })} onClose={vi.fn()} onSaved={onSaved} />,
    );

    await user.click(screen.getByRole('button', { name: /Attach signed split sheet/i }));
    await user.click(screen.getByRole('button', { name: /Attach society registration extract/i }));

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Move to review/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onSaved.mock.calls[0][0].stage).toBe('REVIEW');
  });

  it('requires both an outcome and reasoning before closing', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    renderApp(
      <DisputeWizard dispute={makeDispute({ stage: 'RESOLUTION' })} onClose={vi.fn()} onSaved={onSaved} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Choose an outcome');

    await user.click(screen.getByLabelText('Claim upheld'));
    expect(screen.getByRole('status')).toHaveTextContent('at least 24 characters');

    await user.type(
      screen.getByLabelText(/Reasoning/),
      'Society extract confirms the claimant share.',
    );

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Close dispute' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const saved = onSaved.mock.calls[0][0] as Dispute;
    expect(saved.stage).toBe('CLOSED');
    expect(saved.outcome).toBe('CLAIM_UPHELD');
  });

  it('stops a viewer moving a dispute at all', () => {
    renderApp(
      <DisputeWizard dispute={makeDispute()} onClose={vi.fn()} onSaved={vi.fn()} />,
      { role: 'viewer' },
    );

    const nextButton = screen.getByRole('button', { name: /Move to evidence/i });
    expect(nextButton).toHaveAttribute('aria-disabled', 'true');
  });

  it('stops an analyst closing a dispute even when the form is complete', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    renderApp(
      <DisputeWizard dispute={makeDispute({ stage: 'RESOLUTION' })} onClose={vi.fn()} onSaved={onSaved} />,
      { role: 'analyst' },
    );

    await user.click(screen.getByLabelText('Claim upheld'));
    await user.type(
      screen.getByLabelText(/Reasoning/),
      'Society extract confirms the claimant share.',
    );

    const closeButton = screen.getByRole('button', { name: 'Close dispute' });
    expect(closeButton).toHaveAttribute('aria-disabled', 'true');
    await user.click(closeButton);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('keeps the dispute where it is when the save fails', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    renderApp(
      <DisputeWizard dispute={makeDispute()} onClose={vi.fn()} onSaved={onSaved} />,
    );

    configureNetwork({ failureRate: 1 });
    await user.click(screen.getByRole('button', { name: /Move to evidence/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The dispute was not moved');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderApp(<DisputeWizard dispute={makeDispute()} onClose={onClose} onSaved={vi.fn()} />);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
