import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from './Pagination';

function setup(overrides = {}) {
  const onPageChange = vi.fn();
  const onPageSizeChange = vi.fn();
  render(
    <Pagination
      page={5}
      pageSize={25}
      pageCount={192}
      total={4800}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
      {...overrides}
    />,
  );
  return { onPageChange, onPageSizeChange };
}

describe('Pagination', () => {
  it('announces the visible range politely', () => {
    setup();
    const summary = screen.getByText(/Showing/);
    expect(summary).toHaveAttribute('aria-live', 'polite');
    expect(summary).toHaveTextContent('Showing 101 to 125 of 4,800 records');
  });

  it('marks the current page', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('disables Previous on the first page and Next on the last', () => {
    setup({ page: 1 });
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    render(
      <Pagination
        page={192}
        pageSize={25}
        pageCount={192}
        total={4800}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('button', { name: 'Next' })[1]).toBeDisabled();
  });

  it('never renders an ellipsis as a button', () => {
    setup({ page: 50 });
    const buttons = screen.getAllByRole('button').map((button) => button.textContent);
    expect(buttons).not.toContain('…');
  });

  it('reports the page and size a person picked', async () => {
    const user = userEvent.setup();
    const { onPageChange, onPageSizeChange } = setup();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(6);

    await user.selectOptions(screen.getByLabelText(/Rows/), '100');
    expect(onPageSizeChange).toHaveBeenCalledWith(100);
  });
});
