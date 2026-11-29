import { expect, test } from '@playwright/test';
import { addFromLibrary } from './helpers';

async function open(page: import('@playwright/test').Page) {
  await page.goto('./');
  await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
}

test.describe('phone width', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test('the page never scrolls sideways and the bar keeps its key buttons', async ({ page }) => {
    await open(page);
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(sw).toBeLessThanOrEqual(iw);
    const bar = page.locator('.toolbar');
    for (const name of ['Add page', 'Library panel', 'Properties panel'])
      await expect(bar.getByRole('button', { name })).toBeVisible();
  });
});

test.describe('200% browser zoom (640 × 360 CSS px)', () => {
  test.use({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
  test('an empty page opens at a readable size with its buttons reachable', async ({ page }) => {
    await open(page);
    const zoom = await page
      .getByTestId('world')
      .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    expect(zoom).toBeGreaterThanOrEqual(0.5 - 1e-6);
    const b = await page.getByRole('button', { name: 'Choose a template' }).boundingBox();
    expect(b!.height).toBeGreaterThanOrEqual(24);
    await expect(page.locator('.toolbar').getByRole('button', { name: 'Add page' })).toBeVisible();
  });
});

test.describe('first run', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test('Add page is quiet while the mockup is one empty page, and primary once there is content', async ({
    page,
  }) => {
    await open(page);
    const add = page.getByRole('button', { name: 'Add page' });
    await expect(add).not.toHaveClass(/btn--primary/);
    await addFromLibrary(page, 'heading', 'Heading 1');
    await expect(add).toHaveClass(/btn--primary/);
  });

  test('on an empty SharePoint page the prompt sits below the site header', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Add page' }).click();
    await page
      .getByRole('group', { name: 'Style kit for the new page' })
      .getByRole('button', { name: 'SharePoint' })
      .click();
    await page.getByRole('menuitem', { name: /Desktop/ }).click();
    const frame = page.locator('.frame').last();
    const empty = frame.locator('.frame__empty');
    await expect(empty).toBeVisible();
    await page.waitForTimeout(500);
    const chromeBottom = await frame.locator('iframe').evaluate((f) => {
      const doc = (f as HTMLIFrameElement).contentDocument!;
      const r = (f as HTMLIFrameElement).getBoundingClientRect();
      const k = r.height / (f as HTMLIFrameElement).offsetHeight;
      let bottom = 0;
      for (const c of doc.getElementById('root')!.children)
        bottom = Math.max(bottom, c.getBoundingClientRect().bottom);
      return r.top + bottom * k;
    });
    expect((await empty.boundingBox())!.y).toBeGreaterThanOrEqual(chromeBottom - 1);
  });
});
