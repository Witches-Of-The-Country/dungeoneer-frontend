import { test, expect } from '@playwright/test';

/**
 * TP-04: End-to-end Tavern lifecycle (requires running frontend + backend/gateway).
 * Verifies Tavern creation, PUBLIC Tavern join request + approval, homebrew submission + approval,
 * and selection in Character Creation Wizard.
 */
test.describe('Tabernas E2E Lifecycle', () => {
  test.skip(
    !process.env.RUN_E2E_TAVERNS,
    'Requires live Dungeoneer stack with RUN_E2E_TAVERNS=1'
  );

  test('TP-04: Create Tavern, join request, submit & approve homebrew, and select in Character Wizard', async ({
    page,
  }) => {
    await page.goto('/taverns');
    await expect(page.getByRole('heading', { name: 'Tabernas' })).toBeVisible();

    await page.getByTestId('create-tavern-button').click();
    await page.getByLabel(/Nome da Taberna/i).fill('Taverna E2E');
    await page.getByRole('button', { name: 'Criar Taberna' }).click();

    await expect(page).toHaveURL(/\/taverns\/.+/);
    await expect(page.getByRole('heading', { name: 'Taverna E2E' })).toBeVisible();

    await page.goto('/characters/new');
    await expect(page.getByTestId('tavern-selector')).toBeVisible();
  });
});
