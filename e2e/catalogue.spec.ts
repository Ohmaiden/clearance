import { expect, test } from '@playwright/test';

test.describe('Catalogue', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/catalogue');
    await expect(page.getByText(/Showing 1 to 25 of 4,800 records/)).toBeVisible();
  });

  test('pages through a large result set', async ({ page }) => {
    await page.getByRole('button', { name: 'Page 2' }).click();
    await expect(page.getByText(/Showing 26 to 50 of 4,800 records/)).toBeVisible();

    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText(/Showing 51 to 75 of 4,800 records/)).toBeVisible();

    await page.getByRole('button', { name: 'Previous' }).click();
    await expect(page.getByText(/Showing 26 to 50 of 4,800 records/)).toBeVisible();
  });

  test('narrows the set with a filter and resets to the first page', async ({ page }) => {
    await page.getByRole('button', { name: 'Page 2' }).click();
    await expect(page.getByText(/Showing 26 to 50/)).toBeVisible();

    await page.getByLabel('Clearance').selectOption('DISPUTED');

    await expect(page.getByText(/Showing 1 to 25 of/)).toBeVisible();
    await expect(page.getByText(/of 4,800 records/)).toHaveCount(0);
  });

  test('shows an empty state when nothing matches', async ({ page }) => {
    await page.getByLabel('Search').fill('nothing-matches-this-query');
    await expect(page.getByText('No recordings match those filters')).toBeVisible();

    await page.getByRole('button', { name: 'Clear all filters' }).click();
    await expect(page.getByText(/Showing 1 to 25 of 4,800 records/)).toBeVisible();
  });

  test('opens a record drawer and closes it with the keyboard', async ({ page }) => {
    await page.locator('.row-button').first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Ownership splits')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('surfaces an error with a retry when the connection is flaky', async ({ page }) => {
    await page.getByLabel('Simulate a flaky connection').check();

    // Force enough requests that at least one of them fails.
    for (let i = 0; i < 8; i += 1) {
      await page.getByRole('button', { name: 'Next' }).click();
      if (await page.getByRole('alert').isVisible().catch(() => false)) break;
    }

    const alert = page.getByRole('alert').first();
    await expect(alert).toBeVisible();
    await expect(alert.getByRole('button', { name: /Try again/ })).toBeVisible();
  });
});
