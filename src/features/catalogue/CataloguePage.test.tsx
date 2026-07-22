import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureNetwork } from '@/api/client';
import { resetStore } from '@/data/store';
import { renderApp } from '@/test/render';
import { CataloguePage } from './CataloguePage';

// No artificial latency in tests. The loading path is covered separately by
// the client tests; here the concern is what ends up on screen.
beforeEach(() => {
  resetStore();
  configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 0 });
});

async function renderCatalogue(role: 'viewer' | 'rights_manager' = 'rights_manager') {
  const utils = renderApp(<CataloguePage />, { role });
  await waitFor(() => expect(screen.getByText(/Showing/)).toBeInTheDocument());
  return utils;
}

describe('CataloguePage', () => {
  it('shows a skeleton first, then real rows', async () => {
    configureNetwork({ minLatency: 40, maxLatency: 40 });
    const { container } = renderApp(<CataloguePage />);

    expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(0);

    await waitForElementToBeRemoved(() => container.querySelector('.skeleton'));
    expect(screen.getAllByRole('row').length).toBeGreaterThan(2);
  });

  it('reports the visible slice of the full dataset', async () => {
    await renderCatalogue();
    const summary = screen.getByText(/Showing/);
    expect(summary).toHaveTextContent('Showing 1 to 25 of 4,800 records');
  });

  it('jumps to a numbered page and steps forward with Next', async () => {
    const user = userEvent.setup();
    await renderCatalogue();

    await user.click(screen.getByRole('button', { name: 'Page 2' }));
    await waitFor(() =>
      expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 26 to 50'),
    );

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 51 to 75'),
    );
  });

  it('changes the page size and re-reads the totals', async () => {
    const user = userEvent.setup();
    await renderCatalogue();

    await user.selectOptions(screen.getByLabelText(/Rows/), '10');

    await waitFor(() =>
      expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1 to 10 of 4,800'),
    );
  });

  it('filters by clearance status and narrows the total', async () => {
    const user = userEvent.setup();
    await renderCatalogue();

    await user.selectOptions(screen.getByLabelText('Clearance'), 'DISPUTED');

    await waitFor(() => {
      expect(screen.getByText(/Showing/)).not.toHaveTextContent('of 4,800');
    });
  });

  it('shows an empty state, not a blank table, when nothing matches', async () => {
    const user = userEvent.setup();
    await renderCatalogue();

    await user.type(screen.getByLabelText('Search'), 'qqqzzz-nothing');

    expect(
      await screen.findByText('No recordings match those filters', undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
  });

  it('marks the sorted column for assistive technology and flips direction', async () => {
    const user = userEvent.setup();
    await renderCatalogue();

    const header = screen.getByRole('columnheader', { name: /Streams, 30 days/ });
    expect(header).toHaveAttribute('aria-sort', 'descending');

    await user.click(within(header).getByRole('button'));
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'ascending'));
  });

  it('surfaces a retryable error when the service fails', async () => {
    configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 1 });
    renderApp(<CataloguePage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Rights service/);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('recovers when the retry succeeds', async () => {
    const user = userEvent.setup();
    configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 1 });
    renderApp(<CataloguePage />);

    const alert = await screen.findByRole('alert');
    configureNetwork({ failureRate: 0 });
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/Showing/)).toHaveTextContent('of 4,800 records');
  });

  it('opens a record in a dialog and traps the heading there', async () => {
    const user = userEvent.setup();
    await renderCatalogue();

    const firstRowButton = screen.getAllByRole('row')[1].querySelector('.row-button');
    await user.click(firstRowButton as HTMLElement);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Ownership splits')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('blocks export for a viewer and explains who can do it', async () => {
    await renderCatalogue('viewer');

    const exportButton = screen.getByRole('button', { name: 'Export filtered set' });
    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('note')).toHaveTextContent('Viewer cannot export catalogue');
  });

  it('allows export for a rights manager', async () => {
    await renderCatalogue('rights_manager');
    const exportButton = screen.getByRole('button', { name: 'Export filtered set' });
    expect(exportButton).not.toHaveAttribute('aria-disabled');
  });
});
