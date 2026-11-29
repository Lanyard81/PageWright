import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 1700, height: 1000 } });

async function loadSample(page: Page) {
  await page.goto('./');
  await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
  await page.getByRole('button', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: /Sample: Licence renewal/ }).click();
  await expect(page.locator('.link-badge').first()).toBeVisible();
}

test('every link in the sample has a tag naming its page, and a click selects the item', async ({
  page,
}) => {
  await loadSample(page);
  const count = await page.locator('.link-badge').count();
  expect(count).toBeGreaterThanOrEqual(2);
  const names = await page.locator('.link-badge__name').allTextContents();
  expect(names.every((n) => n.trim().length > 0)).toBe(true);

  await page.locator('.link-badge').first().click();
  await expect(page.getByLabel('Go to page')).toBeFocused();
  // The page it goes to is outlined while the item is selected.
  await expect(page.locator('.frame--link-target')).toHaveCount(1);
});

test('the page lists its links and each row selects its item', async ({ page }) => {
  await loadSample(page);
  await page.locator('.frame__label').first().click();
  const rows = page.getByRole('list', { name: 'Links on this page' }).getByRole('button');
  expect(await rows.count()).toBeGreaterThanOrEqual(1);
  await rows.first().click();
  await expect(page.getByLabel('Go to page')).toBeVisible();
});

test('no tags in Preview, in the page itself, or when switched off', async ({ page }) => {
  await loadSample(page);
  const inPage = await page
    .locator('iframe.frame__iframe')
    .first()
    .evaluate((f) =>
      (f as HTMLIFrameElement).contentDocument!.documentElement.outerHTML.includes('link-badge'),
    );
  expect(inPage).toBe(false);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.locator('.link-badge')).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.locator('.link-badge').first()).toBeVisible();

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Show prototype links').uncheck();
  await page.keyboard.press('Escape');
  await expect(page.locator('.link-badge')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.getByLabel('Search commands').fill('prototype links');
  await expect(
    page.getByRole('dialog', { name: 'Command palette' }).getByRole('option').first(),
  ).toContainText('Show prototype links');
});
