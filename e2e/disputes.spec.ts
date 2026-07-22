import { expect, test } from '@playwright/test';

test.describe('Dispute workflow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/disputes');
    await expect(page.getByRole('heading', { name: 'Disputes' })).toBeVisible();
  });

  test('walks a dispute from evidence through to closed', async ({ page }) => {
    await page.getByLabel('Stage').selectOption('EVIDENCE');
    await page.locator('.row-button').first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Attach documents until the workflow stops objecting.
    const blocker = dialog.getByRole('status');
    for (let i = 0; i < 3; i += 1) {
      if (!(await blocker.isVisible().catch(() => false))) break;
      await dialog.getByRole('button', { name: /^Attach / }).nth(i).click();
    }

    await dialog.getByRole('button', { name: /Move to review/i }).click();
    await expect(dialog.locator('[aria-current="step"]')).toContainText('Review');

    await dialog.getByRole('button', { name: /Move to resolution/i }).click();
    await expect(dialog.getByLabel('Claim upheld')).toBeVisible();

    await dialog.getByLabel('Splits amended').check();
    await dialog
      .getByLabel(/Reasoning/)
      .fill('Society registration extract confirms the claimant share of 12.5 percent.');

    await dialog.getByRole('button', { name: 'Close dispute' }).click();
    await expect(dialog.locator('[aria-current="step"]')).toContainText('Closed');
  });

  test('stops a viewer moving a dispute forward', async ({ page }) => {
    await page.getByLabel('Acting as').selectOption('viewer');
    await page.locator('.row-button').first().click();

    const dialog = page.getByRole('dialog');
    const advance = dialog.getByRole('button', { name: /Move to |Close dispute/ });
    await expect(advance).toHaveAttribute('aria-disabled', 'true');
  });

  test('reaches a dispute by deep link from the catalogue', async ({ page }) => {
    await page.goto('/catalogue');
    await page.getByLabel('Clearance').selectOption('DISPUTED');
    await expect(page.getByText(/Showing 1 to 25/)).toBeVisible();

    await page.locator('.row-button').first().click();
    await page.getByRole('link', { name: 'Open the dispute' }).click();

    await expect(page).toHaveURL(/\/disputes\?focus=DSP-/);
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});
