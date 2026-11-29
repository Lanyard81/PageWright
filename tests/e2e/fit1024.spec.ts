import { expect, test, type Page } from '@playwright/test';
import { addFromLibrary } from './helpers';

/** Visible elements whose text is wider than their box (cut off). */
const clipped = (page: Page, selector: string) =>
  page.evaluate((sel) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      if (!el.offsetParent || el.clientWidth === 0) continue;
      if (el.scrollWidth > el.clientWidth + 1)
        out.push(
          `${el.className} ${el.scrollWidth}>${el.clientWidth} “${(el.textContent ?? '').trim().slice(0, 20)}”`,
        );
    }
    return out;
  }, selector);

for (const width of [1024, 1100, 1280]) {
  test(`no cut-off text in the library header or hint bar at ${width}px, and the hint clears the zoom cluster`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 768 });
    await page.goto('./');
    await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
    expect(await clipped(page, '.library__head *, .canvas-hint, .canvas-hint *')).toEqual([]);
    const hint = await page.locator('.canvas-hint').boundingBox();
    const zoom = await page.locator('.zoom-controls').boundingBox();
    if (hint && zoom)
      expect(
        hint.x + hint.width <= zoom.x ||
          hint.y + hint.height <= zoom.y ||
          hint.y >= zoom.y + zoom.height,
      ).toBe(true);
  });
}

test('a newly added item is scrolled into view without changing the zoom', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./');
  await expect(page.getByTestId('viewport')).toHaveAttribute('data-fitted', 'true');
  await page.getByRole('button', { name: 'Add page' }).click();
  await page.getByRole('menuitem', { name: /iPhone/ }).click();
  await page.getByLabel('Zoom level').selectOption('100');
  const zoomOf = () =>
    page.getByTestId('world').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  const z = await zoomOf();
  for (let i = 0; i < 6; i++) await addFromLibrary(page, 'card', 'Default');
  const sel = page.locator('.ov-select').last();
  await expect(sel).toBeVisible();
  const vp = (await page.getByTestId('viewport').boundingBox())!;
  const b = (await sel.boundingBox())!;
  expect(b.y).toBeGreaterThanOrEqual(vp.y - 1);
  expect(b.y + Math.min(b.height, 40)).toBeLessThanOrEqual(vp.y + vp.height);
  expect(await zoomOf()).toBeCloseTo(z, 5);
});
