import { expect, test } from '@playwright/test';
import { addFromLibrary, openSample } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
});

test('the Add page menu labels its two choices', async ({ page }) => {
  await page.getByRole('button', { name: 'Add page' }).click();
  await expect(page.locator('.menu__label-text', { hasText: 'Layout' })).toBeVisible();
  await expect(page.locator('.menu__label-text', { hasText: 'Style kit' })).toBeVisible();
});

test('samples: every button names its sample, and each kit has one', async ({ page }) => {
  await page.getByRole('button', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: 'Try a sample…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Try a sample' });
  const names = await dialog
    .getByRole('button', { name: /^Open / })
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBeGreaterThanOrEqual(5);
  await dialog.getByRole('button', { name: 'Open Simple product site' }).click();
  await expect(page.getByTestId('frame-kit').first()).toHaveText('Simple');
  await openSample(page, 'SharePoint team site');
  await expect(page.getByTestId('frame-kit').first()).toHaveText('SharePoint');
});

test('File menu: one AI instructions item and one sample item', async ({ page }) => {
  await page.getByRole('button', { name: 'File' }).click();
  await expect(page.getByRole('menuitem', { name: /Screenshot to page/ })).toHaveCount(1);
  await expect(page.getByRole('menuitem', { name: /Sample:/ })).toHaveCount(0);
  expect(await page.getByRole('menuitem').count()).toBeLessThanOrEqual(11);
});

test('Help stays on the bar at 1280', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.toolbar').getByRole('button', { name: 'Help' })).toBeVisible();
});

test('a bad page description is explained inside the import dialog', async ({ page }) => {
  await page.getByRole('button', { name: 'File' }).click();
  await page.getByRole('menuitem', { name: /Import a page description/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Import a page description' });
  await dialog.getByLabel('Page description (JSON)').fill('{"nope": true}');
  await dialog.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText(/page spec|description/);
});

test('page Properties says "Page", offers Duplicate as, and the library says how to add', async ({
  page,
}) => {
  await expect(page.getByText('Click a tile to add it, or drag it onto the page.')).toBeVisible();
  await addFromLibrary(page, 'heading', 'Heading 1');
  await page.locator('.frame__label').first().click();
  await expect(page.locator('.prop-section__title', { hasText: /^Page$/ })).toBeVisible();
  await page.getByLabel('Duplicate as').selectOption({ label: 'Tablet' });
  await expect(page.locator('.frame')).toHaveCount(2);
});

test('reopening a mockup with content says so', async ({ page }) => {
  await addFromLibrary(page, 'heading', 'Heading 1');
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.locator('.toast')).toContainText('Opened your last mockup');
});

test('the screenshot guide walks through copy, chat and import, and opens Import', async ({
  page,
}) => {
  await page.keyboard.press('Control+k');
  await page.getByLabel('Search commands').fill('screenshot');
  await page.keyboard.press('Enter');
  const guide = page.getByRole('dialog', { name: 'Turn a screenshot into a page' });
  await expect(guide.getByRole('listitem')).toHaveCount(4);
  await expect(guide.getByRole('button', { name: /^Copy for / })).toHaveCount(3);
  await guide.getByRole('button', { name: 'Import the answer…' }).click();
  await expect(page.getByRole('dialog', { name: 'Import a page description' })).toBeVisible();
});
