import { expect, test } from '@playwright/test';

/**
 * Keyboard only paths. These are the ones that break silently when a component
 * is refactored, so they are worth pinning down.
 */
test.describe('Keyboard access', () => {
  test('the skip link jumps straight to the main region', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('a drawer traps focus and hands it back on close', async ({ page }) => {
    await page.goto('/catalogue');
    await expect(page.getByText(/Showing 1 to 25/)).toBeVisible();

    const trigger = page.locator('.row-button').first();
    await trigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' }).first()).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('sortable headers are operable from the keyboard', async ({ page }) => {
    await page.goto('/catalogue');
    await expect(page.getByText(/Showing 1 to 25/)).toBeVisible();

    const header = page.getByRole('columnheader', { name: /Streams, 30 days/ });
    await expect(header).toHaveAttribute('aria-sort', 'descending');

    await header.getByRole('button').focus();
    await page.keyboard.press('Enter');
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
  });
});
