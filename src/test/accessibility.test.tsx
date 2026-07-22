import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import type { AxeResults } from 'axe-core';
import { configureNetwork } from '@/api/client';
import { resetStore } from '@/data/store';
import { renderApp } from '@/test/render';
import { CataloguePage } from '@/features/catalogue/CataloguePage';
import { DisputesPage } from '@/features/disputes/DisputesPage';
import { OverviewPage } from '@/features/overview/OverviewPage';

/**
 * Automated accessibility checks.
 *
 * axe catches the mechanical failures: missing labels, broken ARIA references,
 * bad contrast, controls with no accessible name. It does not catch whether the
 * focus order makes sense or whether a live region says something useful, which
 * is why the keyboard paths in `e2e/accessibility.spec.ts` exist alongside it.
 *
 * Loading and error states get their own checks. A screen that is accessible
 * when populated can still be unusable while it is empty or broken.
 */

beforeEach(() => {
  resetStore();
  configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 0 });
});

/**
 * Colour contrast is switched off here, not ignored.
 *
 * jsdom has no layout or paint step, so axe cannot read a computed colour and
 * falls back to a canvas API jsdom does not implement. Leaving the rule on
 * produces stack traces and a pass that means nothing. Contrast is a property
 * of the rendered pixels, so it belongs in a real browser: the palette in
 * `styles/tokens.css` is built to WCAG AA against the surfaces it sits on, and
 * the Playwright suite runs in Chromium where the rule can actually evaluate.
 */
const AXE_OPTIONS = {
  rules: { 'color-contrast': { enabled: false } },
};

function expectNoViolations(results: AxeResults) {
  const messages = results.violations.map(
    (violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`,
  );
  expect(messages).toEqual([]);
}

describe('accessibility', () => {
  it('the catalogue has no violations once loaded', async () => {
    const { container } = renderApp(<CataloguePage />);
    await waitFor(() => expect(screen.getByText(/Showing/)).toBeInTheDocument());

    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('the catalogue has no violations while still loading', async () => {
    configureNetwork({ minLatency: 400, maxLatency: 400 });
    const { container } = renderApp(<CataloguePage />);

    expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('the catalogue has no violations in its error state', async () => {
    configureNetwork({ minLatency: 0, maxLatency: 0, failureRate: 1 });
    const { container } = renderApp(<CataloguePage />);

    await screen.findByRole('alert');
    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('the record drawer has no violations', async () => {
    const user = userEvent.setup();
    const { container } = renderApp(<CataloguePage />);
    await waitFor(() => expect(screen.getByText(/Showing/)).toBeInTheDocument());

    await user.click(screen.getAllByRole('row')[1].querySelector('.row-button')!);
    await screen.findByRole('dialog');

    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('the disputes queue has no violations', async () => {
    const { container } = renderApp(<DisputesPage />, { route: '/disputes' });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Disputes' })).toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.getAllByRole('row').length).toBeGreaterThan(1));

    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('the dispute wizard has no violations', async () => {
    const user = userEvent.setup();
    const { container } = renderApp(<DisputesPage />, { route: '/disputes' });
    await waitFor(() => expect(screen.getAllByRole('row').length).toBeGreaterThan(1));

    await user.click(screen.getAllByRole('row')[1].querySelector('.row-button')!);
    await screen.findByRole('dialog');

    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('the overview has no violations', async () => {
    const { container } = renderApp(<OverviewPage />);
    await waitFor(() =>
      expect(screen.getByText(/Recordings under management/)).toBeInTheDocument(),
    );

    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);

  it('a denied action keeps an accessible description of why', async () => {
    const { container } = renderApp(<CataloguePage />, { role: 'viewer' });
    await waitFor(() => expect(screen.getByText(/Showing/)).toBeInTheDocument());

    const exportButton = screen.getByRole('button', { name: 'Export filtered set' });
    const describedBy = exportButton.getAttribute('aria-describedby');

    expect(describedBy).toBeTruthy();
    expect(container.querySelector(`#${CSS.escape(describedBy!)}`)).toHaveTextContent(
      /Viewer cannot export catalogue/,
    );

    expectNoViolations(await axe(container, AXE_OPTIONS));
  }, 20_000);
});
